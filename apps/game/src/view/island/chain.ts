/**
 * The chain's drawing (docs/design/garden-worlds.md section 2): every island but the one the
 * screen centres on, and the bridges between them, as bodies the scene bakes once per size and
 * draws behind it. Positions come from `state/island/chain.ts`, in the Rose Bed's tile space, so
 * a body's offset is where its frame sits relative to the Rose Bed's frame. Pure.
 */

import { BRIDGES, CHAIN } from '../../state/island/chain.ts';
import type { ChainBridge, ChainState } from '../../state/island/chain.ts';
import { fullyPlanted, resolveIsland } from '../../state/island/types.ts';
import type { Planted } from '../../state/island/types.ts';
import { project, SLAB, TILE_H, TILE_W } from './geo.ts';
import type { Origin } from './geo.ts';
import { drawIsland, ISLAND_FRAME, islandFrame } from './island.ts';
import type { Frame } from './island.ts';
import { lineD, polyD } from './paint.ts';
import type { Pt, Shape } from './paint.ts';
import type { Theme } from './theme.ts';

/** A baked layer of the chain: its shapes in its own frame, and where that frame sits. */
export interface Body {
  /** Stable name: the scene keeps one bake per body. */
  readonly id: string;
  readonly shapes: readonly Shape[];
  readonly frame: Frame;
  /** Its frame's top left, in the main frame's pixels. */
  readonly dx: number;
  readonly dy: number;
  /** A baked blur, in frame pixels (a planned island). */
  readonly blur?: number;
  readonly alpha?: number;
  /** Lower in the chain than the island in front (nearer the viewer): drawn over it, not behind. */
  readonly front?: boolean;
}

/** How soft a planned island is baked (the round 3 blur level), and how faded. */
export const PLANNED_BLUR = 3;
export const PLANNED_ALPHA = 0.85;

/** A palette of night: every face of an island not designed yet. */
export function silhouetteTheme(): Theme {
  const hi = 'isle-silhouette', lo = 'isle-silhouette-lo';
  return {
    sky: [hi, hi, hi], line: 'isle-silhouette-line', grass: [hi, hi], cap: [lo, lo], side: [hi, lo], path: hi, kerb: [hi, lo],
    soil: lo, water: lo, leaf: [hi, lo], bloom: [hi, hi, hi], arch: lo, plinth: [[hi, lo], [hi, lo], [lo, lo], [lo, lo]],
  };
}

/** Where chain island `n`'s origin falls in the main frame. */
export function chainOrigin(n: number, frame: Frame = ISLAND_FRAME): Pt {
  const c = CHAIN[n]!;
  return project(frame, c.at.i, c.at.j, c.at.z);
}

/**
 * Island `n`'s own frame (`islandFrame`, sized to it), shifted so island `n` sits at that frame's
 * origin: the frame the home draws in when `n` is the island it centres on. Chain island 0 sits at
 * the origin already, so its frame is `frame` itself.
 */
export function chainFrame(n: number, frame: Frame = islandFrame(CHAIN[n]!.island)): Frame {
  const [x, y] = chainOrigin(n, frame);
  return { ...frame, ox: 2 * frame.ox - x, oy: 2 * frame.oy - y };
}

/** How far above a tile's top a tap still lands on it: the tallest pieces' height (a tree's crown). */
const TAP_LIFT = 60;
/** How far from an island's middle (frame pixels) a tap off every island still means that island. */
const TAP_REACH = 210;

/** How deep under its top a tile's column counts as the island: its soil slab and the plinth's first, full layer. */
const COLUMN = SLAB + 18;

/**
 * The chain island drawn under frame point (`x`, `y`). A tile's top and the column under it (its
 * walls and the plinth's first layer) are solid: a point on one belongs to its island, the front
 * island (the lower in the chain) winning where two meet. Failing that, a point up to `TAP_LIFT`
 * above a tile's top (a piece standing there) belongs to the tile nearest under it. Null off every
 * island. Islands are of every size, so this asks their footprints, not their middles.
 */
export function chainIslandAt(x: number, y: number, frame: Frame = ISLAND_FRAME): number | null {
  let best: number | null = null, gap = Infinity;
  CHAIN.forEach((c, n) => {
    for (const t of c.island.tiles) {
      // The tile top's middle; its diamond reaches TILE_W / 2 across and narrows to the sides.
      const [px, py] = project(frame, c.at.i + t.i + 0.5, c.at.j + t.j + 0.5, c.at.z + t.e);
      const u = Math.abs(x - px) / (TILE_W / 2), half = (TILE_H / 2) * (1 - u), dy = py - y;
      if (u > 1 || dy < -half - t.e - COLUMN || dy > TAP_LIFT + half) continue;
      // Zero on the top or its column; above it, how far.
      const d = Math.max(0, dy - half);
      // CHAIN runs front to back, so on a tie the island already found is the one in front.
      if (d < gap) { gap = d; best = n; }
    }
  });
  return best;
}

/** The chain island a tap at frame point (`x`, `y`) means: the one drawn there, else the nearest middle within reach. */
export function chainTapTarget(x: number, y: number, frame: Frame = ISLAND_FRAME): number | null {
  const at = chainIslandAt(x, y, frame);
  if (at !== null) return at;
  let best: number | null = null, dist = TAP_REACH;
  CHAIN.forEach((_, n) => {
    const [cx, cy] = chainCentre(n, frame), d = Math.hypot(x - cx, y - cy);
    if (d <= dist) { dist = d; best = n; }
  });
  return best;
}

/** Chain island `n`'s middle, in the main frame (the camera centres islands on this). */
export function chainCentre(n: number, frame: Frame = ISLAND_FRAME): Pt {
  const c = CHAIN[n]!;
  const is = c.island.tiles.map((t) => t.i), js = c.island.tiles.map((t) => t.j);
  const ci = (Math.min(...is) + Math.max(...is) + 1) / 2, cj = (Math.min(...js) + Math.max(...js) + 1) / 2;
  return project(frame, c.at.i + ci, c.at.j + cj, c.at.z);
}

/**
 * Chain island `n` as a body: blurred while planned, a silhouette while a mystery. It is drawn with
 * `planted` (the player's own planting) or, without one, fully planted (a preview of an island not
 * reached). `frame` places it: the frame of the island the home centres on (`chainFrame`).
 */
export function islandBody(n: number, state: ChainState, planted?: Planted, frame: Frame = ISLAND_FRAME, friendHome = false): Body {
  const c = CHAIN[n]!;
  const [x, y] = chainOrigin(n, frame);
  // Drawn in a frame of its own (sized for it, its own origin), placed by `frame`.
  const own = islandFrame(c.island);
  const shapes = drawIsland(resolveIsland(c.island, planted ?? fullyPlanted(c.island), friendHome), {
    frame: own, ...(c.mystery ? { theme: silhouetteTheme() } : {}),
  }).filter((s) => !s.motion);
  return {
    id: `island-${c.island.id}-${state}`, shapes, frame: own, dx: x - own.ox, dy: y - own.oy,
    ...(state === 'planned' ? { blur: PLANNED_BLUR, alpha: PLANNED_ALPHA } : {}),
  };
}

/**
 * Everything of the chain but island `skip` (drawn as the main bake), back to front: each island
 * further up, then the bridge that leads down from it. What comes after `skip` (the bridge down
 * from it and every island lower) is nearer the viewer, so it is marked `front`. A bridge stands,
 * lit, once the island it leads to is reached (or is in `builtInto`: a world flight has just built
 * it); until then it is only a dotted ghost line, for the fireflies to build when the world before
 * is done. `planted` holds the player's planting by island id, `friends` the islands whose friend has
 * moved in (their area finished); positions are in `chainFrame(skip)`.
 */
export function chainBodies(
  states: readonly ChainState[], skip: number, builtInto: ReadonlySet<number> = new Set(),
  planted: ReadonlyMap<string, Planted> = new Map(), frame: Frame = chainFrame(skip), friends: ReadonlySet<string> = new Set(),
): Body[] {
  const out: Body[] = [];
  let front = false;
  const add = (b: Body) => out.push(front ? { ...b, front: true } : b);
  for (let n = CHAIN.length - 1; n >= 0; n--) {
    if (n === skip) front = true;
    else add(islandBody(n, states[n] ?? 'planned', planted.get(CHAIN[n]!.island.id), frame, friends.has(CHAIN[n]!.island.id)));
    for (const b of BRIDGES) {
      if (b.to !== n) continue;
      const built = !b.ghost && (builtInto.has(n) || states[n] === 'current' || states[n] === 'reached');
      add(bridgeBody(b, built, frame));
    }
  }
  return out;
}

/** A bridge's body: planks between ropes with lamps on its posts once built; a dotted ghost before. */
export function bridgeBody(b: ChainBridge, built: boolean, frame: Frame = ISLAND_FRAME): Body {
  // Its own frame: the bridge's box with room for posts, lamps and glows.
  const ends = [b.a, b.b].flatMap((p) => [project(frame, p.i - 0.5, p.j, p.z), project(frame, p.i + 0.5, p.j, p.z + 24)]);
  const pad = 24;
  const x0 = Math.min(...ends.map((p) => p[0])) - pad, y0 = Math.min(...ends.map((p) => p[1])) - pad;
  const x1 = Math.max(...ends.map((p) => p[0])) + pad, y1 = Math.max(...ends.map((p) => p[1])) + pad;
  const o: Origin = { ox: frame.ox - x0, oy: frame.oy - y0 };
  const own: Frame = { ...o, w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) };
  return { id: `bridge-${b.from}-${b.to}-${built ? 'built' : 'ghost'}`, shapes: bridgeShapes(own, b, built ? 1 : 0), frame: own, dx: x0, dy: y0 };
}

/** How many planks a bridge has (three a tile). */
export const plankCount = (b: ChainBridge): number => Math.max(4, Math.round(Math.hypot(b.b.i - b.a.i, b.b.j - b.a.j) * 3));

/**
 * A bridge `built` of the way across (0: a dotted ghost line; 1: whole, posts, ropes and lamps).
 * Part built, as the world flight lays it, the newest plank glows where a firefly set it down,
 * and the ghost line carries on to the far side.
 */
export function bridgeShapes(o: Origin, b: ChainBridge, built: number): Shape[] {
  const P = (i: number, j: number, z: number): Pt => project(o, i, j, z);
  const along = (t: number) => ({ i: b.a.i + (b.b.i - b.a.i) * t, j: b.a.j + (b.b.j - b.a.j) * t, z: b.a.z + (b.b.z - b.a.z) * t });
  const out: Shape[] = [];
  const planks = plankCount(b);
  const laid = b.ghost ? 0 : built >= 1 ? planks : Math.floor(Math.max(0, built) * planks);
  if (laid < planks) {
    const t0 = laid / planks;
    const pts = Array.from({ length: 9 }, (_, k) => { const p = along(t0 + ((1 - t0) * k) / 8); return P(p.i, p.j, p.z); });
    out.push({ d: `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}`, stroke: 'isle-light', width: 2, opacity: 0.4, dash: [1, 7], round: true });
  }
  if (laid === 0) return out;
  const half = 0.34;
  for (let k = 0; k < laid; k++) {
    const p = along(k / planks), q = along((k + 0.72) / planks);
    out.push({
      d: polyD([P(p.i - half, p.j, p.z), P(p.i + half, p.j, p.z), P(q.i + half, q.j, q.z), P(q.i - half, q.j, q.z)]),
      fill: k % 2 ? 'isle-plank' : 'isle-plank-lo', stroke: 'isle-rope', width: 0.6,
    });
  }
  // The posts at the near end stand with the first plank, the far ones with the last.
  const posts: [number, number][] = [];
  for (const t of laid === planks ? [0, 1] : [0]) for (const side of [-1, 1]) {
    const p = along(t);
    const [x0, y0] = P(p.i + side * half, p.j, p.z), [x1, y1] = P(p.i + side * half, p.j, p.z + 14);
    out.push({ d: lineD([x0, y0], [x1, y1]), stroke: 'isle-plank-lo', width: 2.2, round: true });
    posts.push([x1, y1]);
  }
  if (laid < planks) {
    // A plank just set down glows where its firefly left it.
    const p = along((laid - 0.6) / planks), [x, y] = P(p.i, p.j, p.z);
    out.push({ glow: 'warm', cx: x, cy: y, rx: 12, ry: 12, opacity: 0.9 });
    return out;
  }
  // Whole: ropes sag between the posts, and a lamp glows on each.
  for (const side of [-1, 1]) {
    const [ax, ay] = P(b.a.i + side * half, b.a.j, b.a.z + 12), [bx, by] = P(b.b.i + side * half, b.b.j, b.b.z + 12);
    const mx = (ax + bx) / 2, my = (ay + by) / 2 + 7;
    out.push({ d: `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`, stroke: 'isle-rope', width: 1, opacity: 0.9 });
  }
  for (const [x, y] of posts) out.push({ glow: 'warm', cx: x, cy: y - 2, rx: 9, ry: 9, opacity: 0.9 });
  return out;
}

/** The path a world flight's fireflies follow, in the main frame: off one island, over its bridge, onto the next. */
export function flightPath(from: number, frame: Frame = ISLAND_FRAME): Pt[] {
  const b = BRIDGES.find((x) => x.from === from);
  if (!b) return [];
  const lift = 26;
  return [
    chainCentre(from, frame),
    project(frame, b.a.i, b.a.j, b.a.z + lift),
    project(frame, (b.a.i + b.b.i) / 2, (b.a.j + b.b.j) / 2, (b.a.z + b.b.z) / 2 + lift + 8),
    project(frame, b.b.i, b.b.j, b.b.z + lift),
    chainCentre(b.to, frame),
  ];
}

/** A point `p` (0 to 1) of the way along a polyline, by length. */
export function along(path: readonly Pt[], p: number): Pt {
  if (path.length === 0) return [0, 0];
  const lens = path.slice(1).map((q, k) => Math.hypot(q[0] - path[k]![0], q[1] - path[k]![1]));
  let d = Math.max(0, Math.min(1, p)) * lens.reduce((a, b) => a + b, 0);
  for (let k = 0; k < lens.length; k++) {
    const l = lens[k]!;
    if (d <= l && l > 0) {
      const a = path[k]!, b = path[k + 1]!, f = d / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    d -= l;
  }
  return path[path.length - 1]!;
}
