import { describe, expect, it } from 'vitest';
import { chainFit, panBy, viewPlacement, zoomAbout } from '../src/view/island/camera.ts';
import type { Placement } from '../src/view/island/fit.ts';

const base: Placement = { x: 40, y: 120, k: 0.8, w: 390, h: 844 };
const mid = { x: 195, y: 400 };
const screen = (at: Placement, f: { x: number; y: number }) => ({ x: at.x + f.x * at.k, y: at.y + f.y * at.k });
const frameAt = (at: Placement, s: { x: number; y: number }) => ({ x: (s.x - at.x) / at.k, y: (s.y - at.y) / at.k });

describe('the island camera', () => {
  it('at zoom 1 is the fitted placement moved by the pan', () => {
    expect(viewPlacement(base, { x: 0, y: 0 }, 1, mid)).toEqual(base);
    const at = viewPlacement(base, { x: 10, y: -5 }, 1, mid);
    expect(at.x).toBeCloseTo(base.x + 10 * base.k);
    expect(at.y).toBeCloseTo(base.y - 5 * base.k);
    expect(at.k).toBe(base.k);
  });

  it('zooms about the middle: the frame point on it stays there', () => {
    const pan = { x: 30, y: 12 };
    const before = frameAt(viewPlacement(base, pan, 1, mid), mid);
    const after = viewPlacement(base, pan, 0.4, mid);
    expect(after.k).toBeCloseTo(base.k * 0.4);
    const f = frameAt(after, mid);
    expect(f.x).toBeCloseTo(before.x);
    expect(f.y).toBeCloseTo(before.y);
  });

  it('zooms about any screen point (the cursor, the fingers): the frame point under it stays under it', () => {
    const pan = { x: -20, y: 40 }, cursor = { x: 300, y: 650 };
    const f = frameAt(viewPlacement(base, pan, 0.9, mid), cursor);
    const pan2 = zoomAbout(base, pan, 0.9, mid, 0.35, cursor);
    const s = screen(viewPlacement(base, pan2, 0.35, mid), f);
    expect(s.x).toBeCloseTo(cursor.x);
    expect(s.y).toBeCloseTo(cursor.y);
  });

  it('pans by screen pixels at any zoom', () => {
    const pan = { x: 5, y: 5 };
    const a = viewPlacement(base, pan, 0.5, mid), b = viewPlacement(base, panBy(base, pan, 0.5, 24, -16), 0.5, mid);
    expect(b.x - a.x).toBeCloseTo(24);
    expect(b.y - a.y).toBeCloseTo(-16);
  });

  it('fits the whole chain: every island\'s content inside the space, never zooming in', () => {
    // Three islands, the last one wider than the others.
    const box = (x: number, y: number, half = 160) => ({ left: x - half, right: x + half, top: y - 150, bottom: y + 160 });
    const boxes = [box(0, 0), box(300, -500), box(-200, -900, 220)];
    const { z, centre } = chainFit(base, { w: 360, h: 560 }, boxes);
    expect(z).toBeCloseTo(Math.min(360 / (880 * 0.8), 560 / (1210 * 0.8)));
    expect(centre).toEqual({ x: 20, y: -445 });
    expect(chainFit(base, { w: 5000, h: 5000 }, boxes).z).toBe(1);
    expect(chainFit(base, { w: 0, h: 0 }, boxes).z).toBe(0.05);
  });
});
