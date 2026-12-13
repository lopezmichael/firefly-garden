import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRIDGES, CHAIN, chainStates, tileUnder } from '../src/state/island/chain.ts';
import { along, bridgeShapes, chainBodies, chainCentre, chainFrame, chainIslandAt, chainOrigin, chainTapTarget, flightPath, plankCount, PLANNED_BLUR, silhouetteTheme } from '../src/view/island/chain.ts';
import { chainContent, CONTENT, islandContent } from '../src/view/island/fit.ts';
import { GLADE_ISLAND } from '../src/state/island/glade.ts';
import { MYSTERY_ISLET, ORCHARD_ISLAND } from '../src/state/island/orchard.ts';
import { ROSE_BED_ISLAND } from '../src/state/island/rose-bed.ts';
import { ISLAND_FRAME, islandFrame, islandReach } from '../src/view/island/island.ts';
import { project } from '../src/view/island/geo.ts';
import { GLOW_STOPS, isGlow } from '../src/view/island/paint.ts';
import type { Shape } from '../src/view/island/paint.ts';

const declared = new Set([...readFileSync(join(import.meta.dirname, '../src/theme.css'), 'utf8').matchAll(/--ff-([a-z0-9-]+):\s*#/g)].map((m) => m[1]!));
const tokensOf = (shapes: readonly Shape[]) => new Set(shapes.flatMap((s) => (isGlow(s) ? GLOW_STOPS[s.glow].map(([, t]) => t) : [s.fill, s.stroke].filter((t): t is string => t !== undefined))));
const planks = (shapes: readonly Shape[]) => shapes.filter((s) => !isGlow(s) && s.fill !== undefined).length;
const dashed = (shapes: readonly Shape[]) => shapes.filter((s) => !isGlow(s) && s.dash).length;

describe('the chain of islands (state/island/chain.ts)', () => {
  it('lands each bridge end on a tile of its island, at that tile\'s height', () => {
    for (const b of BRIDGES) {
      const len = Math.hypot(b.b.i - b.a.i, b.b.j - b.a.j);
      // Just inside each end, so a bridge meeting a tile's edge counts as on it.
      const di = ((b.b.i - b.a.i) / len) * 0.01, dj = ((b.b.j - b.a.j) / len) * 0.01;
      for (const [n, p, s] of [[b.from, b.a, -1], [b.to, b.b, 1]] as const) {
        const t = tileUnder(n, { i: p.i + s * di, j: p.j + s * dj });
        expect(t, `bridge ${b.from}→${b.to} at island ${n}`).not.toBeNull();
        expect(t!.e + CHAIN[n]!.at.z).toBe(p.z);
      }
    }
  });

  it('climbs: each island higher than the last, and only the last a mystery', () => {
    CHAIN.forEach((c, n) => { if (n > 0) expect(c.at.z).toBeGreaterThan(CHAIN[n - 1]!.at.z); });
    expect(CHAIN.map((c) => !!c.mystery)).toEqual([...Array<boolean>(CHAIN.length - 1).fill(false), true]);
  });

  it('names each island\'s state from the current one', () => {
    for (let now = 0; now < CHAIN.length - 1; now++) {
      expect(chainStates(now)).toEqual(CHAIN.map((c, n) => (c.mystery ? 'mystery' : n < now ? 'reached' : n === now ? 'current' : 'planned')));
    }
    expect(chainStates(0)).toEqual(['current', 'planned', 'planned', 'mystery']);
  });
});

describe('drawing the chain (view/island/chain.ts)', () => {
  const plank = BRIDGES.find((b) => !b.ghost)!, ghost = BRIDGES.find((b) => b.ghost)!;

  it('draws an unbuilt bridge as a ghost line, then plank by plank, then whole with ropes and lamps', () => {
    const n = plankCount(plank);
    expect(planks(bridgeShapes(ISLAND_FRAME, plank, 0))).toBe(0);
    expect(dashed(bridgeShapes(ISLAND_FRAME, plank, 0))).toBe(1);
    const half = bridgeShapes(ISLAND_FRAME, plank, 0.5);
    expect(planks(half)).toBe(Math.floor(n / 2));
    expect(dashed(half)).toBe(1);
    // The plank just laid glows.
    expect(half.filter(isGlow)).toHaveLength(1);
    const whole = bridgeShapes(ISLAND_FRAME, plank, 1);
    expect(planks(whole)).toBe(n);
    expect(dashed(whole)).toBe(0);
    expect(whole.filter(isGlow)).toHaveLength(4);
    // Building never draws more than whole, and a ghost to a mystery is never built.
    expect(planks(bridgeShapes(ISLAND_FRAME, plank, 3))).toBe(n);
    expect(planks(bridgeShapes(ISLAND_FRAME, ghost, 1))).toBe(0);
  });

  it('blurs a planned island, draws a mystery in silhouette, and builds a bridge once its island is reached', () => {
    const now = chainBodies(chainStates(0), 0);
    const orchard = now.find((b) => b.id.startsWith(`island-${CHAIN[1]!.island.id}`))!;
    expect(orchard.blur).toBe(PLANNED_BLUR);
    const islet = now.find((b) => b.id.startsWith(`island-${MYSTERY_ISLET.id}`))!;
    const silhouette = new Set(Object.values(silhouetteTheme()).flat(2));
    expect([...tokensOf(islet.shapes)].filter((t) => !silhouette.has(t) && !t.startsWith('isle-light'))).toEqual([]);
    expect(now.map((b) => b.id).filter((id) => id.startsWith('bridge'))).toEqual(['bridge-2-3-ghost', 'bridge-1-2-ghost', 'bridge-0-1-ghost']);
    const after = chainBodies(chainStates(0), 0, new Set([1]));
    expect(after.map((b) => b.id).filter((id) => id.startsWith('bridge'))).toEqual(['bridge-2-3-ghost', 'bridge-1-2-ghost', 'bridge-0-1-built']);
    expect(chainBodies(chainStates(1), 1).find((b) => b.id.startsWith('bridge-0-1'))!.id).toBe('bridge-0-1-built');
    // On the Orchard the Glade is planned and blurred; once the Glade is reached its bridge stands, and the one on to the islet stays a ghost.
    expect(chainBodies(chainStates(1), 1).find((b) => b.id.startsWith(`island-${GLADE_ISLAND.id}`))!.blur).toBe(PLANNED_BLUR);
    const glade = chainBodies(chainStates(2), 2).map((b) => b.id).filter((id) => id.startsWith('bridge'));
    expect(glade).toEqual(['bridge-2-3-ghost', 'bridge-1-2-built', 'bridge-0-1-built']);
  });

  it('paints the chain only with tokens declared in theme.css', () => {
    const used = new Set<string>();
    for (const b of [...chainBodies(chainStates(0), 0), ...chainBodies(chainStates(1), 1)]) for (const t of tokensOf(b.shapes)) used.add(t);
    for (const t of Object.values(silhouetteTheme()).flat(2)) used.add(t);
    expect([...used].filter((t) => !declared.has(t))).toEqual([]);
  });

  it('flies the world flight from one island over its bridge to the next', () => {
    const path = flightPath(0);
    expect(path.length).toBeGreaterThan(2);
    expect(flightPath(CHAIN.length - 1)).toEqual([]);
    // Up the chain: it ends higher on screen than it starts.
    expect(path.at(-1)![1]).toBeLessThan(path[0]![1]);
    expect(along(path, 0)).toEqual(path[0]);
    const end = along(path, 1);
    expect(end[0]).toBeCloseTo(path.at(-1)![0]);
    expect(end[1]).toBeCloseTo(path.at(-1)![1]);
    const mid = along([[0, 0], [10, 0], [10, 10]], 0.75);
    expect(mid[0]).toBeCloseTo(10);
    expect(mid[1]).toBeCloseTo(5);
  });

  it('centres any island: its own frame puts it at that frame\'s origin, and the Rose Bed\'s is the main frame', () => {
    expect(chainFrame(0)).toEqual(ISLAND_FRAME);
    for (let n = 0; n < CHAIN.length; n++) {
      const own = islandFrame(CHAIN[n]!.island);
      const [x, y] = chainOrigin(n, chainFrame(n));
      expect(x).toBeCloseTo(own.ox);
      expect(y).toBeCloseTo(own.oy);
    }
    // Moving the camera between islands is the same whichever island the frame centres on.
    const d = (f: typeof ISLAND_FRAME) => chainCentre(1, f).map((v, k) => v - chainCentre(0, f)[k]!);
    expect(d(chainFrame(1))).toEqual(d(ISLAND_FRAME));
  });

  it('sizes each island\'s frame to it: the Rose Bed keeps the main frame, the 11 x 11 Orchard gets a wider one', () => {
    expect(islandFrame(ROSE_BED_ISLAND)).toBe(ISLAND_FRAME);
    expect(islandContent(ROSE_BED_ISLAND)).toEqual(CONTENT);
    const f = islandFrame(ORCHARD_ISLAND), { half, depth } = islandReach(ORCHARD_ISLAND);
    expect(half).toBe(220);
    expect(depth).toBe(220);
    // Every corner of the Orchard falls inside its frame, with room left for the stones' plinth below.
    expect(f.ox - half).toBeGreaterThan(0);
    expect(f.ox + half).toBeLessThan(f.w);
    expect(f.oy + depth).toBeLessThan(f.h - 72);
    expect(f.oy).toBe(ISLAND_FRAME.oy);
    const c = islandContent(ORCHARD_ISLAND);
    expect([c.left, c.right, c.bottom]).toEqual([-half, half, depth + 40]);
  });

  it('finds the island under a tap by its footprint: every tile, and a crown over it, is its own island\'s', () => {
    for (const n of [0, 1, 2]) {
      const c = CHAIN[n]!;
      for (const t of c.island.tiles) {
        for (const lift of [0, 50]) {
          const [x, y] = project(ISLAND_FRAME, c.at.i + t.i + 0.5, c.at.j + t.j + 0.5, c.at.z + t.e + lift);
          expect(chainIslandAt(x, y), `${c.island.id} (${t.i}, ${t.j}) +${lift}`).toBe(n);
        }
      }
    }
    // The walls under an island's edge tiles are its own: the Orchard's left corner, half way down its slab.
    const o = CHAIN[1]!, corner = o.island.tiles.find((t) => t.i === 0 && t.j === 10)!;
    const [wx, wy] = project(ISLAND_FRAME, o.at.i + 0.1, o.at.j + 11, o.at.z + corner.e - 8);
    expect(chainIslandAt(wx, wy)).toBe(1);
    // Open sky, far from any island.
    expect(chainIslandAt(-2000, -2000)).toBeNull();
  });

  it('takes a tap off every island to the nearest middle within reach, and one in open sky to none', () => {
    // Along the bridge from the Rose Bed to the Orchard: off both islands, each end's half goes to its island.
    const b = BRIDGES[0]!;
    const on = (s: number) => project(ISLAND_FRAME, b.a.i + (b.b.i - b.a.i) * s, b.a.j + (b.b.j - b.a.j) * s, b.a.z + (b.b.z - b.a.z) * s);
    for (const [s, n] of [[0.45, 0], [0.65, 1]] as const) {
      const [x, y] = on(s);
      expect(chainIslandAt(x, y)).toBeNull();
      expect(chainTapTarget(x, y)).toBe(n);
    }
    expect(chainTapTarget(-2000, -2000)).toBeNull();
  });

  it('draws islands lower in the chain over the one shown, and higher ones behind it', () => {
    const fromOrchard = chainBodies(chainStates(1), 1);
    const front = (id: string) => fromOrchard.find((b) => b.id.startsWith(id))!.front === true;
    expect(front('island-rose-bed')).toBe(true);
    expect(front('bridge-0-1')).toBe(true);
    expect(front('island-mystery')).toBe(false);
    expect(front('bridge-1-2')).toBe(false);
    expect(chainBodies(chainStates(0), 0).some((b) => b.front)).toBe(false);
  });

  it('draws another island with the player\'s own planting, and one not reached fully planted', () => {
    const bare = chainBodies(chainStates(1), 1, new Set(), new Map([[ROSE_BED_ISLAND.id, new Map()]]));
    const full = chainBodies(chainStates(1), 1);
    const rose = (bs: typeof bare) => bs.find((b) => b.id.startsWith('island-rose-bed'))!.shapes.length;
    expect(rose(bare)).toBeLessThan(rose(full));
  });

  it('frames the next island up beside the panel, as the Rose Bed\'s wide layout always has', () => {
    expect(chainContent(null)).toEqual(CONTENT);
    const [x, y] = chainCentre(1);
    expect(chainContent({ x: x - ISLAND_FRAME.ox, y: y - ISLAND_FRAME.oy })).toEqual({ left: -160, right: 310, top: -210, bottom: 220 });
  });
});
