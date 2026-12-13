/**
 * A resolved island as shapes in draw order: the plinth, then tiles by i + j and then i (each
 * tile's walls and features with it), the pieces standing on them keyed i + j + 1 + sub, and the
 * waterfall last (docs/design/garden-worlds.md section 2). Pure.
 */

import { tileKey } from '../../state/island/types.ts';
import type { Prop, ResolvedIsland, Tile } from '../../state/island/types.ts';
import type { StoneState } from './fit.ts';
import { Ground } from './geo.ts';
import type { Origin } from './geo.ts';
import { Kit } from './props.ts';
import type { Shape } from './paint.ts';
import { worldTheme } from './theme.ts';
import type { Theme } from './theme.ts';

/** The frame an island is drawn in at 1x: its size, and where tile (0, 0)'s back corner sits. */
export interface Frame extends Origin {
  readonly w: number;
  readonly h: number;
}

/** The boards' frame for a 9 x 9 island (`art/island/render.py`). */
export const ISLAND_FRAME: Frame = { w: 420, h: 470, ox: 210, oy: 120 };

export interface DrawOptions {
  readonly frame?: Frame;
  /**
   * Draw the chapter stones' lanterns, each window as its chapter stands (dark past the list's end).
   * The comparison with the boards leaves them out: the boards had none.
   */
  readonly stones?: readonly StoneState[];
  /** Draw with this palette instead of the island's world's (a silhouette). */
  readonly theme?: Theme;
  /** Leave out the soil plinth under the tiles (a piece drawn on its own, for the plant sheet). */
  readonly plinth?: false;
}

/** A piece's scale when its layout gives none: the boards' sizes. */
const SCALE: Partial<Record<Prop['kind'], number>> = { 'rose-dome': 0.85, 'bloom-dome': 0.85, seedlings: 0.85, 'frog-pad': 0.62, lily: 0.6 };

function prop(kit: Kit, ground: Ground, p: Prop, t: Tile): Shape[] {
  const s = p.scale ?? SCALE[p.kind] ?? 1;
  const [x, y] = ground.topOf(t, p.u ?? 0.5, p.v ?? 0.5);
  switch (p.kind) {
    case 'cottage': return kit.cottage(x, y, s);
    case 'cone-tree': return kit.coneTree(x, y, s);
    case 'round-tree': return kit.sphereTree(x, y, s, undefined, p.variant);
    case 'fruit-tree': return kit.sphereTree(x, y, s, kit.T.bloom[0], p.variant);
    case 'topiary': return kit.topiary(x, y, s);
    // A bed's plantings sit a touch forward on the soil, as on the boards.
    case 'rose-dome': return kit.roseDome(x, y + 2, s);
    case 'bloom-dome': return kit.bloomDome(x, y + 2, s);
    case 'seedlings': return kit.seedlings(x, y + 2, s);
    case 'lamp': return kit.lamp(x, y, s);
    case 'gate': return kit.gate(x, y, s);
    case 'bench': return kit.bench(x, y);
    case 'frog-pad': return kit.frogPad(x, y, s);
    case 'lily': return kit.lily(x, y, s, true);
    case 'snail': return kit.snail(x, y, s);
    case 'hedge': return kit.hedge(x, y, s);
    case 'herb-pots': return kit.herbPots(x, y, s);
    case 'sunflower-pots': return kit.sunflowerPots(x, y, s);
    case 'landing-planks': return kit.landing(x, y, s, 'planks', p.turn);
    case 'landing-stone': return kit.landing(x, y, s, 'stone', p.turn);
    // The Orchard's pieces. Pears and plums are fruit trees in another fruit.
    case 'swing-tree': return kit.swingTree(x, y, s);
    case 'pear-tree': return kit.sphereTree(x, y, s, kit.T.bloom[1], p.variant);
    case 'plum-tree': return kit.sphereTree(x, y, s, 'isle-plum', p.variant);
    case 'well': return kit.well(x, y, s);
    case 'windmill': return kit.windmill(x, y, s);
    case 'cider-press': return kit.ciderPress(x, y, s);
    case 'hives': return kit.hives(x, y, s);
    case 'scarecrow': return kit.scarecrow(x, y, s);
    case 'cart': return kit.cart(x, y, s);
    case 'arbor': return kit.arbor(x, y, s);
    case 'picnic': return kit.picnic(x, y, s);
    case 'fence': return kit.fence(x, y, s);
    case 'hedgehog': return kit.hedgehog(x, y, s);
  }
}

/**
 * Only these pieces, as they stand on the island (the landing drops a newly planted piece in over
 * the island baked without it). Back to front, as the island orders them.
 */
export function drawPieces(r: ResolvedIsland, props: readonly Prop[], opt: DrawOptions = {}): Shape[] {
  const T: Theme = opt.theme ?? worldTheme(r.island.world);
  const ground = new Ground(opt.frame ?? ISLAND_FRAME, T);
  const kit = new Kit(T);
  return [...props]
    .sort((p, q) => p.i + p.j + p.sub - (q.i + q.j + q.sub) || p.i - q.i)
    .flatMap((p) => {
      const t = r.tiles.get(tileKey(p.i, p.j));
      return t ? prop(kit, ground, p, t) : [];
    });
}

export function drawIsland(r: ResolvedIsland, opt: DrawOptions = {}): Shape[] {
  const frame = opt.frame ?? ISLAND_FRAME;
  const T: Theme = opt.theme ?? worldTheme(r.island.world);
  const ground = new Ground(frame, T);
  const kit = new Kit(T);
  const at = (i: number, j: number) => r.tiles.get(tileKey(i, j));
  const faces = new Map(r.faces.map((f) => [`${f.i},${f.j},${f.side}`, f.kind]));
  const stairs = new Map(r.stairs.map((s) => [tileKey(s.i, s.j), s]));

  const items: { key: readonly [number, number, number]; shapes: Shape[] }[] = [];
  for (const t of r.tiles.values()) {
    const stair = stairs.get(tileKey(t.i, t.j));
    const shapes = stair ? ground.stairs(stair) : ground.tile(t, at, (side) => faces.get(`${t.i},${t.j},${side}`));
    items.push({ key: [t.i + t.j, t.i, 0], shapes });
  }
  for (const p of r.props) {
    const t = at(p.i, p.j);
    if (t) items.push({ key: [p.i + p.j + 1 + p.sub, p.i, 1], shapes: prop(kit, ground, p, t) });
  }
  const stones = opt.stones;
  if (stones) {
    r.island.stones.forEach((st, k) => {
      const t = at(st.i, st.j);
      if (!t) return;
      const [x, y] = ground.topOf(t);
      items.push({ key: [st.i + st.j + 1.6, st.i, 1], shapes: kit.lantern(x, y, stones[k] ?? 'dark') });
    });
  }
  for (const l of r.lanterns) {
    const a = at(l.from.i, l.from.j), b = at(l.to.i, l.to.j);
    if (!a || !b) continue;
    const [x1, y1] = ground.topOf(a), [x2, y2] = ground.topOf(b);
    items.push({ key: [l.order, l.from.i, 1], shapes: l.kind === 'bunting' ? kit.bunting(x1, y1 - l.lift, x2, y2 - l.lift) : kit.lanternString(x1, y1 - l.lift, x2, y2 - l.lift) });
  }
  items.sort((p, q) => p.key[0] - q.key[0] || p.key[1] - q.key[1] || p.key[2] - q.key[2]);

  return [
    ...(opt.plinth === false ? [] : ground.plinth([...r.tiles.values()].map((t) => [t.i, t.j] as const))),
    ...items.flatMap((x) => x.shapes),
    ...r.waterfalls.flatMap((w) => ground.waterfall(w.i0, w.i1, w.j, w.e, w.drop)),
  ];
}
