import { describe, expect, it } from 'vitest';
import type { Side } from '../src/view/art/geometry.ts';
import { BEAM, beamEnds, beamRetract, beamReveal, bushLayout, gazeMotes, quiver, cappedRipple, CELEBRATION, dotPositions, FACE_CENTER_Y, flightAt, FLY_BOXES, bloomDelays, haloStrength, MOTION_TIMING, pieceLayout, SPORE_SLOTS, syncFlash, outlinePolylines, rippleDelays, ROSE_SLOTS, ROSE_VARIANTS, roseVariants, plumeBox, sideOf, SIDE_STEPS, UNIT } from '../src/view/art/geometry.ts';

const DOT_R = 3.6;

describe('bush dots', () => {
  it('one dot per wanted firefly, centred, 10 units apart', () => {
    for (let n = 1; n <= 5; n++) {
      const d = dotPositions(n, 62);
      expect(d).toHaveLength(n);
      expect(d.every((p) => p.y === 62)).toBe(true);
      const mid = d.reduce((a, p) => a + p.x, 0) / n;
      expect(mid).toBeCloseTo(UNIT / 2, 6);
      for (let k = 1; k < n; k++) expect(d[k]!.x - d[k - 1]!.x).toBe(10);
    }
  });

  it('wraps into two rows above five, so eight dots still fit the face', () => {
    for (let n = 6; n <= 8; n++) {
      const d = dotPositions(n, 62);
      expect(d).toHaveLength(n);
      expect(new Set(d.map((p) => p.y)).size).toBe(2);
      for (const p of d) {
        expect(p.x - DOT_R).toBeGreaterThan(4);
        expect(p.x + DOT_R).toBeLessThan(UNIT - 4);
      }
    }
  });

  it('never runs onto the front edge, even on a wilted bush with eight', () => {
    for (const kind of ['numbered', 'wilted'] as const) {
      for (const p of dotPositions(8, bushLayout(kind).dotsY)) expect(p.y + DOT_R).toBeLessThan(77);
    }
  });

  it('none for a bush that wants none', () => {
    expect(dotPositions(0, 62)).toEqual([]);
  });
});

describe('roses', () => {
  it('pick three different drawings per bush, the same every time', () => {
    for (let cell = 0; cell < 200; cell++) {
      const v = roseVariants(cell);
      expect(new Set(v).size).toBe(3);
      expect(v.every((x) => x >= 0 && x < ROSE_VARIANTS)).toBe(true);
      expect(roseVariants(cell)).toEqual(v);
    }
  });

  it('vary from bush to bush', () => {
    const firsts = new Set(Array.from({ length: 40 }, (_, cell) => roseVariants(cell)[0]));
    expect(firsts.size).toBe(ROSE_VARIANTS);
  });

  it('stay clear of the number and the dots', () => {
    const { numberY, dotsY } = bushLayout('numbered');
    // The number: 30-unit Young Serif centred on (42, numberY), a digit about 18 wide and 22 tall.
    const number = { x0: 33, x1: 51, y0: numberY - 11, y1: numberY + 11 };
    for (const r of ROSE_SLOTS) {
      // The rose is a circle of radius 8 in its 20-unit box.
      const cx = r.x + r.size / 2, cy = r.y + r.size / 2, rad = (8 / 20) * r.size;
      const nx = Math.max(number.x0, Math.min(cx, number.x1)), ny = Math.max(number.y0, Math.min(cy, number.y1));
      expect(Math.hypot(cx - nx, cy - ny), `rose at ${r.x},${r.y} touches the number`).toBeGreaterThan(rad);
      expect(cy + rad).toBeLessThan(dotsY - DOT_R);
      expect(cx - rad).toBeGreaterThanOrEqual(0);
      expect(cx + rad).toBeLessThanOrEqual(UNIT);
    }
  });

  it('fireflies sit on the middle of the face, above the front edge', () => {
    expect(FACE_CENTER_Y).toBe((1 + 77) / 2);
  });
});

describe('the mushroom', () => {
  // The great cap at the tiles' angle (view/art/mushroom.ts): a 23-unit cap standing at (42, 33),
  // lifted 9 on its stem and foreshortened to 0.8; shrivelled, 0.86 of the size on a 0.55 lift.
  const cap = (wilted: boolean) => {
    const r = wilted ? 23 * 0.86 : 23, lift = wilted ? 9 * 0.55 : 9;
    return { cx: 42, cy: 33 - lift * 0.55, rx: r, ry: r * 0.8 };
  };
  const inside = (e: { cx: number; cy: number; rx: number; ry: number }, x: number, y: number) =>
    ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2 < 1;

  it('writes its number on the great cap, wanting and shrivelled', () => {
    for (const wilted of [false, true]) {
      const { numberY } = pieceLayout('mushroom', wilted ? 'wilted' : 'numbered');
      // The number: 30-unit Young Serif centred on (42, numberY), a digit about 18 wide and 22 tall.
      for (const [x, y] of [[33, numberY - 11], [51, numberY - 11], [33, numberY + 11], [51, numberY + 11]] as const) {
        expect(inside(cap(wilted), x, y), `corner ${x},${y} off the cap`).toBe(true);
      }
    }
  });

  it('keeps its four dots on the face, below the cap', () => {
    for (const kind of ['numbered', 'wilted'] as const) {
      const { dotsY } = pieceLayout('mushroom', kind);
      for (const p of dotPositions(4, dotsY)) {
        expect(p.y + DOT_R).toBeLessThan(77);
        expect(inside(cap(kind === 'wilted'), p.x, p.y - DOT_R)).toBe(false);
      }
    }
  });

  it('puffs its spores clear of the number and the dots', () => {
    const { numberY, dotsY } = pieceLayout('mushroom', 'numbered');
    const number = { x0: 33, x1: 51, y0: numberY - 11, y1: numberY + 11 };
    for (const r of SPORE_SLOTS) {
      // The puff's mist is a circle of radius 9.5 in its 20-unit box.
      const cx = r.x + r.size / 2, cy = r.y + r.size / 2, rad = (9.5 / 20) * r.size;
      const nx = Math.max(number.x0, Math.min(cx, number.x1)), ny = Math.max(number.y0, Math.min(cy, number.y1));
      expect(Math.hypot(cx - nx, cy - ny), `puff at ${r.x},${r.y} touches the number`).toBeGreaterThan(rad);
      expect(cy + rad).toBeLessThan(dotsY - DOT_R);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.size).toBeLessThanOrEqual(UNIT);
    }
  });
});

describe('hint reason outline', () => {
  const g = { cell: 84, gap: 6, pad: 5 };
  const lines = (p: number[][]) => p.filter((l) => l.length === 4);
  const arcs = (p: number[][]) => p.filter((l) => l.length > 4);

  it('rounds a single cell on all four corners, half a gap outside it', () => {
    const p = outlinePolylines([{ r: 0, c: 0 }], g, 8);
    expect(lines(p)).toHaveLength(4);
    expect(arcs(p)).toHaveLength(4);
    const xs = p.flat().filter((_, i) => i % 2 === 0);
    expect(Math.min(...xs)).toBeCloseTo(g.pad - g.gap / 2, 6);
    expect(Math.max(...xs)).toBeCloseTo(g.pad + g.cell + g.gap / 2, 6);
  });

  it('draws two neighbours as one shape: no line between them, four outer corners only', () => {
    const p = outlinePolylines([{ r: 0, c: 1 }, { r: 0, c: 2 }], g, 8);
    expect(arcs(p)).toHaveLength(4);
    // Top and bottom are split per cell (2 + 2), plus the two ends: no edge down the middle.
    expect(lines(p)).toHaveLength(6);
    const midX = g.pad + 2 * (g.cell + g.gap) - g.gap / 2;
    expect(lines(p).some((l) => l[0] === midX && l[2] === midX)).toBe(false);
  });

  it('closes: every line end meets another line or an arc end', () => {
    const p = outlinePolylines([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }], g, 8);
    const ends = p.flatMap((l) => [[l[0]!, l[1]!], [l[l.length - 2]!, l[l.length - 1]!]]);
    for (const [x, y] of ends) {
      const meets = ends.filter(([a, b]) => Math.hypot(a! - x!, b! - y!) < 1e-6).length;
      expect(meets).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('motion timing', () => {
  // A 5-wide board; the firefly or last placement at the centre, cell 12 (row 2, col 2).
  const W = 5, CENTER = 12;

  it('spreads light outward along the row and column, nearest first', () => {
    const d = rippleDelays([13, 14, 7, 2], CENTER, W, MOTION_TIMING.spreadPerCell, true, true);
    expect(d.get(13)).toBe(MOTION_TIMING.spreadPerCell);
    expect(d.get(14)).toBe(2 * MOTION_TIMING.spreadPerCell);
    expect(d.get(7)).toBe(MOTION_TIMING.spreadPerCell);
    expect(d.get(2)).toBe(2 * MOTION_TIMING.spreadPerCell);
  });

  it('ripples the solve bloom out in rings from the last firefly', () => {
    const d = rippleDelays([12, 13, 18, 0, 24], CENTER, W, MOTION_TIMING.bloomPerCell, true);
    expect(d.get(12)).toBe(0);
    expect(d.get(13)!).toBeLessThan(d.get(18)!);
    expect(d.get(0)).toBe(d.get(24));
    expect(d.get(0)!).toBeGreaterThan(d.get(18)!);
  });

  it('under reduced motion, every moment lands at once (state stays, movement goes)', () => {
    const cells = Array.from({ length: 25 }, (_, i) => i);
    for (const manhattan of [true, false]) {
      const d = rippleDelays(cells, CENTER, W, 100, false, manhattan);
      expect(d.size).toBe(25);
      expect([...d.values()].every((ms) => ms === 0)).toBe(true);
    }
  });
});

describe('firefly parts are baked tight but whole', () => {
  // The extents of each drawing in pieces.ts (centre ± radius, path bounds), stroke included.
  const EXTENTS = {
    glow: { x0: 42 - 26, y0: 46 - 26, x1: 42 + 26, y1: 46 + 26 },
    shadow: { x0: 45 - 7, y0: 68 - 2.2, x1: 45 + 7, y1: 68 + 2.2 },
    wingL: { x0: 24 - 1, y0: 28 - 1, x1: 39 + 1, y1: 44 + 1 },
    wingR: { x0: 45 - 1, y0: 28 - 1, x1: 60 + 1, y1: 44 + 1 },
    // Tail, head, curled antennae, and the conflict's shiver lines: the outer curves
    // (M17 35 q-6 10 0 20 and its mirror) peak at x 14 and 70, plus half their 1.6 stroke.
    body: { x0: 14 - 0.8, y0: 29 - 0.8, x1: 70 + 0.8, y1: 55.5 + 0.8 },
    // Dashed halo (r 25, stroke 2.6) and the seal (63..78, 6..21).
    halo: { x0: 42 - 26.3, y0: 6, x1: 78, y1: 44 + 26.3 },
  } as const;

  it.each(Object.keys(EXTENTS) as (keyof typeof EXTENTS)[])('%s fits its box', (name) => {
    const b = FLY_BOXES[name], e = EXTENTS[name];
    expect(b.x).toBeLessThanOrEqual(e.x0);
    expect(b.y).toBeLessThanOrEqual(e.y0);
    expect(b.x + b.w).toBeGreaterThanOrEqual(e.x1);
    expect(b.y + b.h).toBeGreaterThanOrEqual(e.y1);
  });

  it('together they fill far less than one cell per part', () => {
    const area = (b: { w: number; h: number }) => b.w * b.h;
    const perFly = area(FLY_BOXES.glow) + area(FLY_BOXES.shadow) + area(FLY_BOXES.wingL) + area(FLY_BOXES.wingR) + area(FLY_BOXES.body);
    // Five full-cell parts would be 5 × 84²; tight boxes stay under a cell's worth in all.
    expect(perFly).toBeLessThan(UNIT * UNIT);
  });
});

describe('the solve bloom finishes before the next garden', () => {
  it('keeps the ripple pace on small boards and squeezes it on the largest', () => {
    // 4x4 from a corner: the farthest bush is about 4.2 steps away, inside the span.
    const small = bloomDelays([0, 5, 15], 0, 4, true);
    expect(small.get(15)).toBe(Math.round(Math.hypot(3, 3) * MOTION_TIMING.bloomPerCell));
    // 10x10 from a corner: about 12.7 steps would be 1400 ms... and an 18-step reach would not fit.
    const big = bloomDelays(Array.from({ length: 400 }, (_, i) => i), 0, 20, true);
    expect(Math.max(...big.values())).toBeLessThanOrEqual(MOTION_TIMING.bloomSpan);
    const order = [...big].sort((a, b) => a[1] - b[1]).map(([c]) => c);
    expect(order[0]).toBe(0);
  });

  it('opens the last rose within the moment, even on the farthest bush', () => {
    const big = bloomDelays(Array.from({ length: 400 }, (_, i) => i), 0, 20, true);
    const lastRose = MOTION_TIMING.bloomStart + Math.max(...big.values()) + MOTION_TIMING.roseOpen + 2 * MOTION_TIMING.roseStagger;
    expect(lastRose).toBeLessThan(MOMENT_MS);
  });

  it('is all at once without motion', () => {
    expect([...bloomDelays([0, 99], 0, 10, false).values()]).toEqual([0, 0]);
  });
});

/** A solved garden's whole moment stays short: everything on the board lands within this. */
const MOMENT_MS = 3500;

describe('the solve celebration', () => {
  const T = CELEBRATION;

  it('flashes twice, together, and is dark at the start and end', () => {
    expect(syncFlash(0)).toBe(0);
    expect(syncFlash(1)).toBe(0);
    expect(syncFlash(0.25)).toBeCloseTo(1);
    expect(syncFlash(0.75)).toBeCloseTo(1);
    expect(syncFlash(0.5)).toBeCloseTo(0);
  });

  it('swells the halo to full, then settles on the afterglow it keeps', () => {
    expect(haloStrength(0)).toBe(0);
    expect(haloStrength(T.haloRise)).toBeCloseTo(1);
    expect(haloStrength(T.haloRise + T.haloSettle)).toBeCloseTo(T.afterglow);
    expect(haloStrength(60_000)).toBe(T.afterglow);
    // Never brighter than full, never darker than the afterglow once risen.
    for (let ms = T.haloRise; ms < T.haloRise + T.haloSettle; ms += 50) {
      expect(haloStrength(ms)).toBeLessThanOrEqual(1);
      expect(haloStrength(ms)).toBeGreaterThanOrEqual(T.afterglow - 1e-9);
    }
  });

  it('flies each firefly up and out: it starts where it sat and ends gone above', () => {
    const start = flightAt(0, 1.3, 6);
    expect(start.x).toBeCloseTo(0);
    expect(start.y).toBeCloseTo(0);
    expect(start.scale).toBe(1);
    expect(start.alpha).toBe(1);
    const end = flightAt(1, 1.3, 6);
    expect(end.y).toBeCloseTo(-6);
    expect(end.alpha).toBe(0);
    // Always climbing after a gentle start.
    let y = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      const p = flightAt(t, 0.4, 6);
      expect(p.y).toBeLessThan(y);
      y = p.y;
    }
  });

  it('releases every firefly and lands the last one within the moment', () => {
    const order = cappedRipple(Array.from({ length: 100 }, (_, i) => i), 0, 10, T.releasePerCell, T.releaseSpan, true);
    const lastLanding = T.releaseStart + Math.max(...order.values()) + T.flight;
    expect(lastLanding).toBeLessThan(MOMENT_MS);
  });

  it('brings the card in with the bloom and lets it take taps once the fireflies lift off', () => {
    // Shown as the bloom starts (flow plan A: a player who taps straight away isn't kept waiting
    // for decoration), but a stray tap can't skip the flash and the release.
    expect(T.cardDelay).toBe(MOTION_TIMING.bloomStart);
    expect(T.cardReady).toBe(T.releaseStart);
    expect(T.cardReady).toBeGreaterThan(T.flashStart + T.flashDur);
  });
});

describe('the conflict beam', () => {
  it('runs between two fireflies, pulled clear of both', () => {
    expect(beamEnds({ x: 0, y: 10 }, { x: 100, y: 10 }, 20)).toEqual([20, 10, 80, 10]);
    const down = beamEnds({ x: 5, y: 0 }, { x: 5, y: 60 }, 10)!;
    expect(down[1]).toBeCloseTo(10);
    expect(down[3]).toBeCloseTo(50);
  });

  it('is left out when the fireflies are too close for a visible beam', () => {
    expect(beamEnds({ x: 0, y: 0 }, { x: 30, y: 0 }, 20)).toBeNull();
  });
});

describe('the conflict beam\'s motion (crossed gazes)', () => {
  it('shoots in from both fireflies and stays met', () => {
    expect(beamReveal(0)).toBe(0);
    expect(beamReveal(BEAM.revealMs / 2)).toBeGreaterThan(0.5); // eased out: fast, then settling
    expect(beamReveal(BEAM.revealMs)).toBe(1);
    expect(beamReveal(60_000)).toBe(1);
  });

  it('streams sparks evenly from each firefly toward the meeting point, always inward', () => {
    const now = gazeMotes(1234), later = gazeMotes(1234 + 50);
    expect(now).toHaveLength(BEAM.motes);
    for (const s of now) expect(s).toBeGreaterThanOrEqual(0), expect(s).toBeLessThan(1);
    const sorted = [...now].sort((a, b) => a - b);
    for (let k = 1; k < sorted.length; k++) expect(sorted[k]! - sorted[k - 1]!).toBeCloseTo(1 / BEAM.motes);
    // Each spark moves toward the middle (unless it just wrapped back to its firefly).
    now.forEach((s, k) => { if (later[k]! > s) expect(later[k]! - s).toBeCloseTo(50 / BEAM.motePeriodMs); });
  });

  it('pulls back into the fireflies when the conflict is over', () => {
    expect(beamRetract(0)).toBe(1);
    expect(beamRetract(BEAM.retractMs / 2)).toBeGreaterThan(0.5); // eased in: slow, then gone
    expect(beamRetract(BEAM.retractMs)).toBe(0);
  });

  it('quivers most in the middle and never at the fireflies', () => {
    const peak = BEAM.quiverMs / 2;
    expect(quiver(0, peak)).toBeCloseTo(0);
    expect(quiver(1, peak)).toBeCloseTo(0);
    expect(Math.abs(quiver(0.5, peak))).toBeCloseTo(1);
  });
});

describe('the counting plume', () => {
  const gap = 84 * 0.07;
  it('names the four sides and nothing else', () => {
    SIDE_STEPS.forEach(([dc, dr], k) => expect(sideOf(dc, dr)).toBe(k));
    for (const [dc, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0], [2, 0]] as const) expect(sideOf(dc, dr)).toBeNull();
  });
  it('the cap half on the right reaches half the gap toward its side tile, the side half back', () => {
    expect(plumeBox('cap', 1, gap)).toEqual({ x: 0, y: 0, w: UNIT + gap / 2, h: UNIT });
    expect(plumeBox('side', 1, gap)).toEqual({ x: -gap / 2, y: 0, w: UNIT + gap / 2, h: UNIT });
    expect(plumeBox('cap', 0, gap)).toEqual({ x: 0, y: -gap / 2, w: UNIT, h: UNIT + gap / 2 });
    expect(plumeBox('side', 0, gap)).toEqual({ x: 0, y: 0, w: UNIT, h: UNIT + gap / 2 });
  });
  it('no half ever reaches across its own tile, so a diagonal tile stays clear', () => {
    for (const side of [0, 1, 2, 3] as Side[]) {
      const [dx] = SIDE_STEPS[side]!;
      for (const part of ['cap', 'side'] as const) {
        const b = plumeBox(part, side, gap);
        const [lo, hi] = dx !== 0 ? [b.y, b.y + b.h] : [b.x, b.x + b.w];
        expect(lo).toBe(0);
        expect(hi).toBe(UNIT);
      }
    }
  });
});
