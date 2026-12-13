import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { grownSpots, ROSE_BED } from '../src/state/island/catalog.ts';
import { ORCHARD_ISLAND } from '../src/state/island/orchard.ts';
import { ROSE_BED_ISLAND } from '../src/state/island/rose-bed.ts';
import { fullyPlanted, resolveIsland } from '../src/state/island/types.ts';
import type { Island, Planted } from '../src/state/island/types.ts';
import { CONTENT, fireflyAnchors, MAX_FIREFLIES, MIN_ZOOM, placeIsland } from '../src/view/island/fit.ts';
import { drawIsland, drawPieces, ISLAND_FRAME } from '../src/view/island/island.ts';
import { pieceBox, pieceIsland } from '../src/view/island/thumb.ts';
import { GLOW_STOPS, isGlow, toSvg } from '../src/view/island/paint.ts';
import type { Shape } from '../src/view/island/paint.ts';

/** Chapters 1 to k finished. */
const upTo = (k: number): Set<number> => new Set(Array.from({ length: k }, (_, i) => i + 1));

const SRC = join(import.meta.dirname, '../src');
const declared = new Set([...readFileSync(join(SRC, 'theme.css'), 'utf8').matchAll(/--ff-([a-z0-9-]+):\s*#/g)].map((m) => m[1]!));

/** Every state the island can be drawn in: nothing, each chapter's growth, full, and each other look. */
function states(): [string, Planted][] {
  const full = fullyPlanted(ROSE_BED_ISLAND);
  return [
    ...[0, 1, 2, 3, 4, 5].map((k): [string, Planted] => [`chapter ${k} grown`, grownSpots(ROSE_BED, ROSE_BED_ISLAND, upTo(k))]),
    ...ROSE_BED_ISLAND.spots.flatMap((s) => s.looks.slice(1).map((l): [string, Planted] => [`${s.id}: ${l.id}`, new Map([...full, [s.id, l.id]])])),
  ];
}

const tokensOf = (shapes: readonly Shape[]) => new Set(shapes.flatMap((s) => (isGlow(s) ? GLOW_STOPS[s.glow].map(([, t]) => t) : [s.fill, s.stroke].filter((t): t is string => t !== undefined))));

describe('the island renderer (view/island)', () => {
  it('paints only with colours that are tokens in theme.css', () => {
    const used = new Set<string>();
    for (const [, planted] of states()) for (const t of tokensOf(drawIsland(resolveIsland(ROSE_BED_ISLAND, planted), { stones: true }))) used.add(t);
    // The scene paints its sky, stones' lights, fireflies and Pip with literal token names too.
    for (const f of readdirSync(join(SRC, 'view/island'))) {
      for (const m of readFileSync(join(SRC, 'view/island', f), 'utf8').matchAll(/\b(?:fill|stroke): '([a-z0-9-]+)'/g)) used.add(m[1]!);
    }
    expect([...used].filter((t) => !declared.has(t))).toEqual([]);
    expect(used.size).toBeGreaterThan(30);
  });

  it('draws the same shapes every time, and never a broken number', () => {
    const r = resolveIsland(ROSE_BED_ISLAND, fullyPlanted(ROSE_BED_ISLAND));
    const a = drawIsland(r, { stones: true }), b = drawIsland(r, { stones: true });
    expect(a).toEqual(b);
    const svg = toSvg(a, () => '#000000', ISLAND_FRAME.w, ISLAND_FRAME.h);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('draws the plinth first and the waterfall last', () => {
    const shapes = drawIsland(resolveIsland(ROSE_BED_ISLAND, fullyPlanted(ROSE_BED_ISLAND)));
    expect((shapes[0] as { fill?: string }).fill).toMatch(/plinth-1/);
    expect(shapes.slice(-3).every((s) => s.motion?.kind === 'fall')).toBe(true);
  });

  it('grows more with every finished chapter, and the unplanted island still has its cottage', () => {
    const counts = [0, 1, 2, 3, 4, 5].map((k) => drawIsland(resolveIsland(ROSE_BED_ISLAND, grownSpots(ROSE_BED, ROSE_BED_ISLAND, upTo(k)))).length);
    for (let k = 1; k < counts.length; k++) expect(counts[k]).toBeGreaterThan(counts[k - 1]!);
    expect(grownSpots(ROSE_BED, ROSE_BED_ISLAND, upTo(0)).size).toBe(0);
    expect(grownSpots(ROSE_BED, ROSE_BED_ISLAND, upTo(5))).toEqual(fullyPlanted(ROSE_BED_ISLAND));
    // Which chapters are finished counts, not how many: chapter 2 alone grows chapter 2's spots.
    const two = grownSpots(ROSE_BED, ROSE_BED_ISLAND, new Set([2]));
    expect([...two.keys()].sort()).toEqual(ROSE_BED.filter((s) => s.chapter === 2 && ROSE_BED_ISLAND.spots.some((x) => x.id === s.id)).map((s) => s.id).sort());
    expect(two.size).toBeGreaterThan(0);
    const empty = drawIsland(resolveIsland(ROSE_BED_ISLAND, new Map()));
    expect(empty.some((s) => !isGlow(s) && s.fill === 'isle-cap')).toBe(true);
  });

  it('draws an overhang over open air: no plinth under it, the wall behind it running down past it, its shadow on that wall', () => {
    const island: Island = { ...ROSE_BED_ISLAND, tiles: [{ i: 0, j: 0, e: 42, kind: 'grass' }, { i: 0, j: 1, e: 28, kind: 'grass', under: 18 }], faces: [], stairs: [], props: [], stones: [], spots: [] };
    const shapes = drawIsland(resolveIsland(island, new Map()));
    const svg = toSvg(shapes, () => '#000000', ISLAND_FRAME.w, ISLAND_FRAME.h);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    // The column's left wall (at j = 1) reaches the slab's foot, -16, not the ledge's top, 28.
    const { ox, oy } = ISLAND_FRAME;
    const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    const foot = pt(ox - 20, oy + 10 + 16);
    expect(shapes.some((x) => !isGlow(x) && x.fill === 'world-rose-side' && x.d.includes(foot))).toBe(true);
    // One plinth under the column only: its left face spans j = 1, as if the ledge weren't there.
    const plinth = shapes.filter((x) => !isGlow(x) && x.fill?.startsWith('world-rose-plinth'));
    expect(plinth.some((x) => !isGlow(x) && x.d.includes(foot))).toBe(true);
    expect(plinth.some((x) => !isGlow(x) && x.d.includes(pt(ox - 40, oy + 20 + 16)))).toBe(false);
    // Its shadow, under the slab (18 down to 8) on the column's wall.
    expect(shapes.some((x) => !isGlow(x) && x.fill === 'world-rose-line' && x.opacity === 0.22 && x.d.includes(pt(ox - 20, oy + 10 - 18)))).toBe(true);
  });

  it('draws a lower ledge\'s whole slab beside a higher ledge, its own wall stopping at its underside', () => {
    const island: Island = { ...ROSE_BED_ISLAND, tiles: [{ i: 0, j: 0, e: 56, kind: 'grass' }, { i: 1, j: 0, e: 28, kind: 'grass', under: 21 }, { i: 1, j: 1, e: 42, kind: 'grass', under: 35 }], faces: [], stairs: [], props: [], stones: [], spots: [] };
    const shapes = drawIsland(resolveIsland(island, new Map()));
    const { ox, oy } = ISLAND_FRAME;
    const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    // The low ledge (1, 0)'s left face at j = 1 runs from 28 down to 21, under the high ledge's underside.
    const face = shapes.find((x) => !isGlow(x) && x.fill === 'world-rose-side' && x.d.startsWith(`M${pt(ox + 0, oy + 20 - 28)}`));
    expect(face && !isGlow(face) ? face.d : '').toContain(pt(ox + 20, oy + 30 - 21));
  });

  it('marks what moves, so the bake leaves it out and the scene moves it', () => {
    const kinds = new Set(drawIsland(resolveIsland(ROSE_BED_ISLAND, fullyPlanted(ROSE_BED_ISLAND))).flatMap((s) => (s.motion ? [s.motion.kind] : [])));
    expect([...kinds].sort()).toEqual(['fall', 'hop', 'smoke', 'sway']);
  });
});

describe('placing the island on screen (view/island/fit)', () => {
  // The spaces the home screen leaves the island at its fit sizes (measured from the e2e build), and smaller.
  for (const [w, h, area] of [
    [320, 568, { x: 8, y: 212, w: 304, h: 254 }],
    [390, 844, { x: 8, y: 212, w: 374, h: 530 }],
    [400, 400, { x: 8, y: 212, w: 384, h: 96 }],
    [1280, 720, { x: 8, y: 8, w: 856, h: 704 }],
    [844, 390, { x: 8, y: 8, w: 480, h: 374 }],
    [640, 360, { x: 8, y: 8, w: 300, h: 344 }],
  ] as const) {
    it(`keeps the island's content inside its space at ${w} × ${h}`, () => {
      const at = placeIsland(ISLAND_FRAME, area, { w, h });
      expect(at.fits).toBe(true);
      expect(at.k).toBeGreaterThanOrEqual(MIN_ZOOM);
      const left = at.x + (ISLAND_FRAME.ox + CONTENT.left) * at.k, right = at.x + (ISLAND_FRAME.ox + CONTENT.right) * at.k;
      const top = at.y + (ISLAND_FRAME.oy + CONTENT.top) * at.k, bottom = at.y + (ISLAND_FRAME.oy + CONTENT.bottom) * at.k;
      expect(left).toBeGreaterThanOrEqual(area.x - 0.01);
      expect(right).toBeLessThanOrEqual(area.x + area.w + 0.01);
      expect(top).toBeGreaterThanOrEqual(area.y - 0.01);
      expect(bottom).toBeLessThanOrEqual(area.y + area.h + 0.01);
    });
  }

  it('says when a space is too small to hold the island whole, and keeps the stones tappable', () => {
    const at = placeIsland(ISLAND_FRAME, { x: 0, y: 0, w: 300, h: 40 }, { w: 300, h: 300 });
    expect(at.fits).toBe(false);
    expect(at.k).toBe(MIN_ZOOM);
  });

  it('gives one firefly per glowing garden, up to the cap, the same every launch', () => {
    expect(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 0)).toEqual([]);
    expect(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 7)).toHaveLength(7);
    expect(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 50)).toHaveLength(MAX_FIREFLIES);
    expect(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 12)).toEqual(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 12));
    // A new garden adds a firefly; the others stay where they were.
    expect(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 13).slice(0, 12)).toEqual(fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, 12));
  });
});

describe('a look on its own (the plant sheet cards) and the landing', () => {
  it('shows a look spread over the whole island by the pieces round its spot, big enough to see', () => {
    const card = (id: string) => {
      const spot = ORCHARD_ISLAND.spots.find((s) => s.id === id)!;
      const r = pieceIsland(ORCHARD_ISLAND, spot, spot.looks[0]!);
      return { r, box: pieceBox(r), all: spot.looks[0]!.props!.length };
    };
    // One of the three windmills: the one standing on the spot.
    expect(card('windmill').r.props.map((p) => [p.i, p.j])).toEqual([[10, 10]]);
    // A row: a few of its trees, not the whole island's width.
    const row = card('row-2');
    expect(row.r.props.length).toBeGreaterThan(1);
    expect(row.r.props.length).toBeLessThan(row.all);
    expect(row.box.w).toBeLessThan(200);
  });

  it('draws only the spot and what the look adds, its lowest tile on the ground', () => {
    for (const spot of ROSE_BED_ISLAND.spots) {
      for (const look of spot.looks) {
        const r = pieceIsland(ROSE_BED_ISLAND, spot, look);
        expect(Math.min(...[...r.tiles.values()].map((t) => t.e)), `${spot.id}/${look.id}`).toBeLessThanOrEqual(0);
        expect(r.props).toEqual(look.props ?? []);
        // Every piece stands on a tile the card draws; a window has its wall.
        for (const p of r.props) expect(r.tiles.has(`${p.i},${p.j}`), `${spot.id}/${look.id}`).toBe(true);
        for (const f of r.faces) expect(r.tiles.has(`${f.i},${f.j}`), `${spot.id}/${look.id}`).toBe(true);
        const box = pieceBox(r);
        expect(box.w > 0 && box.h > 0 && Number.isFinite(box.x + box.y), `${spot.id}/${look.id}`).toBe(true);
        // Nothing of the island beside the spot: the cottage never shows on a card.
        expect(r.props.some((p) => p.kind === 'cottage')).toBe(false);
      }
    }
  });

  it('draws just the given pieces for the landing, the same shapes the island draws for them', () => {
    const r = resolveIsland(ROSE_BED_ISLAND, fullyPlanted(ROSE_BED_ISLAND));
    const tree = ROSE_BED_ISLAND.spots.find((s) => s.id === 'tree-1')!.looks[0]!.props!;
    const pieces = drawPieces(r, tree);
    expect(pieces.length).toBeGreaterThan(0);
    const all = new Set(drawIsland(r).map((s) => JSON.stringify(s)));
    for (const s of pieces) expect(all.has(JSON.stringify(s))).toBe(true);
    expect(drawPieces(r, [])).toEqual([]);
  });

  it('leaves out the plinth only when asked', () => {
    const r = resolveIsland(ROSE_BED_ISLAND, new Map());
    expect(drawIsland(r, { plinth: false }).length).toBeLessThan(drawIsland(r).length);
  });
});
