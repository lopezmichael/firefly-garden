import { describe, expect, it } from 'vitest';
import { buildBoard, parseLevel } from '@firefly/core';
import { bandFor, fitBoard, flightPath, gardenRuns, HILLS, hillsFor, keepOrTurn, MIN_TAP, orientFor, releasePath } from '../src/view/layout.ts';

describe('layout bands follow the screen shape', () => {
  it.each([
    ['phone portrait', 390, 844, 'tall'],
    ['small Android portrait', 360, 740, 'tall'],
    ['phone landscape', 844, 390, 'wide'],
    ['iPhone Duo unfolded portrait', 626, 890, 'square'],
    ['iPhone Duo unfolded landscape', 890, 626, 'wide'],
    ['iPhone Duo outer screen', 470, 670, 'square'],
    ['iPad portrait', 820, 1180, 'square'],
    ['desktop', 1280, 720, 'wide'],
  ] as const)('%s → %s', (_name, w, h, band) => {
    expect(bandFor(w, h)).toBe(band);
  });
});

describe('board fit', () => {
  it('an 8x8 board on a 360 px phone with no outer gutter stays near the tap minimum', () => {
    const fit = fitBoard(8, 8, 360, 400);
    expect(fit.width).toBeLessThanOrEqual(360);
    expect(fit.cell).toBeGreaterThanOrEqual(38);
  });

  it('an 8x8 board on the iPhone Duo outer screen clears the tap minimum easily', () => {
    expect(fitBoard(8, 8, 470 - 32, 450).cell).toBeGreaterThanOrEqual(MIN_TAP);
  });

  it('never exceeds the area it is given', () => {
    for (const [c, r, w, h] of [[4, 4, 300, 300], [10, 6, 500, 300], [5, 9, 320, 700]] as const) {
      const fit = fitBoard(c, r, w, h);
      expect(fit.width).toBeLessThanOrEqual(w);
      expect(fit.height).toBeLessThanOrEqual(h);
    }
  });
});

describe('orientation', () => {
  it('turns a wide level on a tall screen and keeps square levels as stored', () => {
    expect(orientFor(9, 5, 360, 600)).toBe('rot90');
    expect(orientFor(9, 5, 800, 360)).toBe('identity');
    expect(orientFor(6, 6, 360, 600)).toBe('identity');
  });

  it('keeps the orientation through a fold unless the board would get too small', () => {
    // Unfolding (more room): keep as is.
    expect(keepOrTurn('identity', 9, 5, 600, 560)).toBe('identity');
    // Folding to a narrow screen where the wide board gets tiny: turn.
    expect(keepOrTurn('identity', 9, 5, 330, 600)).toBe('rot90');
  });
});

describe('jar flight path', () => {
  it('starts at the jar, ends on the tile and rises above both', () => {
    const from = { x: 60, y: 600 }, to = { x: 300, y: 200 };
    const p = flightPath(from, to);
    expect(p[0]).toEqual(from);
    expect(p[p.length - 1]).toEqual(to);
    expect(Math.min(...p.map((q) => q.y))).toBeLessThan(200);
  });
});

describe('hills sit behind the status card', () => {
  const card = { left: 16, top: 600, right: 374, bottom: 720 };

  it('rise just above the card and span the screen in tall and square', () => {
    for (const band of ['tall', 'square'] as const) {
      const h = hillsFor(band, 390, 844, card);
      expect(h.left).toBe(0);
      expect(h.right).toBe(390);
      expect(h.mossTop).toBeLessThan(card.top);
      expect(h.duskTop).toBeLessThan(h.mossTop);
      expect(h.bottom).toBe(844);
    }
  });

  it('stay in the side column, a little past it, in wide', () => {
    const side = { left: 16, top: 520, right: 276, bottom: 700 };
    const h = hillsFor('wide', 1280, 720, side);
    expect(h.right).toBe(side.right + HILLS.wideReach);
    expect(h.right).toBeLessThan(1280 / 2);
  });

  it('never start above the screen, and keep their motes over the hills', () => {
    const h = hillsFor('tall', 390, 844, { left: 16, top: 20, right: 374, bottom: 140 });
    expect(h.duskTop).toBeGreaterThanOrEqual(0);
    expect(h.mossTop).toBeGreaterThanOrEqual(0);
    const g = hillsFor('tall', 390, 844, card);
    expect(g.motes).toHaveLength(HILLS.motes);
    for (const m of g.motes) {
      expect(m.x).toBeGreaterThanOrEqual(g.left - 12);
      expect(m.x).toBeLessThanOrEqual(g.right + 12);
      expect(m.y).toBeLessThan(g.mossTop + 30);
    }
  });
});

describe('a released firefly flies to the progress track', () => {
  const from = { x: 200, y: 500 }, to = { x: 120, y: 40 };

  it('starts on its tile and lands on the track', () => {
    for (const phase of [0, 1.3, 4]) {
      const path = releasePath(from, to, phase);
      expect(path[0]!.x).toBeCloseTo(from.x);
      expect(path[0]!.y).toBeCloseTo(from.y);
      expect(path.at(-1)!.x).toBeCloseTo(to.x);
      expect(path.at(-1)!.y).toBeCloseTo(to.y);
    }
  });

  it('lifts off upward first, and reaches the track from above it, not through the chrome below', () => {
    const path = releasePath(from, to, 0.7);
    expect(path[2]!.y).toBeLessThan(from.y);
    expect(path.at(-2)!.y).toBeLessThan(to.y);
  });

  it('works when the track is beside the board (the wide band), not above it', () => {
    const path = releasePath({ x: 700, y: 300 }, { x: 60, y: 40 }, 2);
    expect(path.at(-1)!.x).toBeCloseTo(60);
    expect(Math.max(...path.map((p) => p.x))).toBeLessThan(800);
  });
});


describe('the solve halo follows the garden', () => {
  const level = (mask: string[]) => buildBoard(parseLevel({ id: 't', w: mask[0]!.length, h: mask.length, mask, bushes: [] }));
  it('is one rectangle exactly the size of the tiles on a full board', () => {
    expect(gardenRuns(level(['###', '###']), 'identity', 3, 2, 10, 2, 5)).toEqual([[5, 5, 34, 22]]);
  });

  it('covers only the garden on a shaped board, rows meeting across the gap', () => {
    // An L: the top row's right cell is outside the garden.
    const runs = gardenRuns(level(['##.', '###']), 'identity', 3, 2, 10, 2, 0);
    expect(runs).toEqual([[0, 0, 23, 11], [0, 11, 34, 11]]);
    // Nothing covers the missing cell (x 24 to 34, y 0 to 10).
    const covers = (x: number, y: number) => runs.some(([rx, ry, w, h]) => x >= rx && x < rx + w && y >= ry && y < ry + h);
    expect(covers(29, 5)).toBe(false);
    expect(covers(5, 5) && covers(29, 16) && covers(5, 11)).toBe(true);
  });
});
