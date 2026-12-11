/**
 * The kit's pieces as shapes: a port of `Props` in `art/island/geo2.py` and the small pieces in
 * `whimsy.py`, with colours as token names. Light comes from the upper left: each shape has a lit
 * half and a shaded half. Every function takes the point the piece stands on and a scale.
 */

import { circleD, ellipseD, n, rectD } from './paint.ts';
import type { Motive, Shape, Token } from './paint.ts';
import type { Theme } from './theme.ts';

export class Kit {
  readonly T: Theme;
  constructor(T: Theme) {
    this.T = T;
  }

  /** The soft themed outline. */
  st(w = 1): { stroke: Token; width: number; round: true } {
    return { stroke: this.T.line, width: w, round: true };
  }

  shadow(x: number, y: number, rx: number, ry: number): Shape {
    return { d: ellipseD(x, y, rx, ry), fill: 'isle-shadow', opacity: 0.28 };
  }

  sphereTree(x: number, y: number, s = 1, fruit?: Token): Shape[] {
    const R = 13 * s;
    const [c1, c2] = this.T.leaf;
    const cy = y - 16 * s - R + 3 * s;
    const out: Shape[] = [
      this.shadow(x, y, 11 * s, 4.5 * s),
      { d: `M${n(x - 1.8 * s)} ${n(y)} V${n(y - 16 * s)} H${n(x + 1.8 * s)} V${n(y)} Z`, fill: this.T.side[1], ...this.st() },
      { d: circleD(x, cy, R), fill: c2 },
      { d: `M${n(x)} ${n(cy - R)} A${n(R)} ${n(R)} 0 0 0 ${n(x)} ${n(cy + R)} A${n(R * 0.55)} ${n(R)} 0 0 1 ${n(x)} ${n(cy - R)} Z`, fill: c1 },
      { d: circleD(x, cy, R), ...this.st() },
    ];
    if (fruit) {
      for (const [dx, dy] of [[-6, -3], [4, 5], [-2, 7], [7, -6]] as const) out.push({ d: circleD(x + dx * s, cy + dy * s, 2 * s), fill: fruit, ...this.st(0.6) });
    }
    return out;
  }

  coneTree(x: number, y: number, s = 1): Shape[] {
    const h = 40 * s, w = 9 * s;
    const [c1, c2] = this.T.leaf;
    const body = `M${n(x)} ${n(y - h)} L${n(x - w)} ${n(y - 2)} Q${n(x)} ${n(y + 2)} ${n(x + w)} ${n(y - 2)} Z`;
    return [
      this.shadow(x, y, 9 * s, 3.5 * s),
      { d: body, fill: c2 },
      { d: `M${n(x)} ${n(y - h)} L${n(x - w)} ${n(y - 2)} Q${n(x - w / 2)} ${n(y + 0.5)} ${n(x)} ${n(y)} Z`, fill: c1 },
      { d: body, ...this.st() },
    ];
  }

  /** A clipped topiary: two balls on a stem. Not on the boards; drawn in the kit's manner. */
  topiary(x: number, y: number, s = 1): Shape[] {
    const [c1, c2] = this.T.leaf;
    const ball = (cy: number, R: number): Shape[] => [
      { d: circleD(x, cy, R), fill: c2 },
      { d: `M${n(x)} ${n(cy - R)} A${n(R)} ${n(R)} 0 0 0 ${n(x)} ${n(cy + R)} A${n(R * 0.55)} ${n(R)} 0 0 1 ${n(x)} ${n(cy - R)} Z`, fill: c1 },
      { d: circleD(x, cy, R), ...this.st() },
    ];
    return [
      this.shadow(x, y, 8 * s, 3.2 * s),
      { d: `M${n(x - 1.5 * s)} ${n(y)} V${n(y - 30 * s)} H${n(x + 1.5 * s)} V${n(y)} Z`, fill: this.T.side[1], ...this.st() },
      ...ball(y - 13 * s, 7.5 * s),
      ...ball(y - 31 * s, 6 * s),
    ];
  }

  dome(x: number, y: number, s = 1, blooms?: readonly Token[]): Shape[] {
    const w = 12 * s, h = 12 * s;
    const [c1, c2] = this.T.leaf;
    const body = `M${n(x - w)} ${n(y)} A${n(w)} ${n(h)} 0 0 1 ${n(x + w)} ${n(y)} Q${n(x)} ${n(y + 4 * s)} ${n(x - w)} ${n(y)} Z`;
    const out: Shape[] = blooms ? [] : [this.shadow(x, y + 1, 12 * s, 4 * s)];
    out.push(
      { d: body, fill: c2 },
      { d: `M${n(x - w)} ${n(y)} A${n(w)} ${n(h)} 0 0 1 ${n(x + 1)} ${n(y - h)} Q${n(x - 4 * s)} ${n(y - h * 0.4)} ${n(x - 1 * s)} ${n(y + 2.5 * s)} Q${n(x - w / 2)} ${n(y + 2 * s)} ${n(x - w)} ${n(y)} Z`, fill: c1 },
      { d: body, ...this.st() },
    );
    if (blooms) {
      const at = [[-6, -6], [3, -10], [7, -3], [-1, -2], [-8, -1]] as const;
      at.forEach(([dx, dy], k) => out.push({ d: circleD(x + dx * s, y + dy * s, 2.5 * s), fill: blooms[k % blooms.length]!, ...this.st(0.5) }));
    }
    return out;
  }

  /** A rose bed's dome: the boards' blooms in the world's three pinks. */
  roseDome(x: number, y: number, s = 1): Shape[] {
    const [b0, b1, b2] = this.T.bloom;
    return this.dome(x, y, s, [b0, b1, b2, b1, b2]);
  }

  /** A bloom bed's dome: mixed colours, the lanterns' (not on the boards). */
  bloomDome(x: number, y: number, s = 1): Shape[] {
    return this.dome(x, y, s, ['isle-lantern-2', 'isle-lantern-5', 'isle-lantern-4', 'isle-lantern-3', 'isle-lantern-1']);
  }

  sapling(x: number, y: number, s = 1): Shape[] {
    const [c1, c2] = this.T.leaf;
    return [
      { d: `M${n(x)} ${n(y)} V${n(y - 9 * s)}`, stroke: this.T.side[1], width: 1.4 },
      { d: `M${n(x)} ${n(y - 6 * s)} q-6 -1 -7 -6 q5 0 7 6 z`, fill: c1, ...this.st(0.7) },
      { d: `M${n(x)} ${n(y - 8 * s)} q6 -2 6 -7 q-5 1 -6 7 z`, fill: c2, ...this.st(0.7) },
    ];
  }

  /** A seedling bed's planting: three saplings in a row across the soil. */
  seedlings(x: number, y: number, s = 1): Shape[] {
    return [...this.sapling(x - 7 * s, y - 2 * s, s * 0.8), ...this.sapling(x + 7 * s, y - 2 * s, s * 0.8), ...this.sapling(x, y + 2 * s, s * 0.9)];
  }

  /** A low clipped hedge: a long leafy mound (the boards had none; the prototype's block read as a box). */
  hedge(x: number, y: number, s = 1): Shape[] {
    const [c1, c2] = this.T.leaf;
    const w = 15 * s, h = 13 * s;
    const body = `M${n(x - w)} ${n(y)} Q${n(x - w - 1 * s)} ${n(y - h)} ${n(x - w * 0.3)} ${n(y - h)} Q${n(x + w * 0.4)} ${n(y - h - 2 * s)} ${n(x + w)} ${n(y - h * 0.6)} Q${n(x + w + 2 * s)} ${n(y - 2 * s)} ${n(x + w)} ${n(y)} Q${n(x)} ${n(y + 4 * s)} ${n(x - w)} ${n(y)} Z`;
    return [
      this.shadow(x, y + 1, 16 * s, 5 * s),
      { d: body, fill: c2 },
      { d: `M${n(x - w)} ${n(y)} Q${n(x - w - 1 * s)} ${n(y - h)} ${n(x - w * 0.3)} ${n(y - h)} Q${n(x - 2 * s)} ${n(y - h + 1 * s)} ${n(x - 1 * s)} ${n(y - h * 0.5)} Q${n(x - 3 * s)} ${n(y + 1 * s)} ${n(x - w)} ${n(y)} Z`, fill: c1 },
      { d: body, ...this.st() },
    ];
  }

  /** One terracotta pot, standing at (x, y): a tapered body under a rim, lit on its left. */
  pot(x: number, y: number, s = 1): Shape[] {
    const S = (v: number) => v * s;
    const body = `M${n(x - S(4.5))} ${n(y - S(8))} L${n(x - S(3.4))} ${n(y)} Q${n(x)} ${n(y + S(1.4))} ${n(x + S(3.4))} ${n(y)} L${n(x + S(4.5))} ${n(y - S(8))} Z`;
    return [
      { d: body, fill: 'isle-pot-lo' },
      { d: `M${n(x - S(4.5))} ${n(y - S(8))} L${n(x - S(3.4))} ${n(y)} Q${n(x - S(1.2))} ${n(y + S(1))} ${n(x)} ${n(y + S(1.1))} L${n(x)} ${n(y - S(8))} Z`, fill: 'isle-pot' },
      { d: body, ...this.st(0.8) },
      { d: rectD(x - S(5.4), y - S(10.4), S(10.8), S(2.6)), fill: 'isle-pot', ...this.st(0.8) },
    ];
  }

  /** Where the cottage's three pots stand around (x, y), back to front. */
  private potSpots(x: number, y: number, s: number): (readonly [number, number, number])[] {
    return [[x + 5 * s, y - 5 * s, 0.85], [x - 7 * s, y - 2 * s, 0.95], [x + 1 * s, y + 3 * s, 1]];
  }

  /** The cottage pots, planted with herbs: three pots, each a leafy tuft. */
  herbPots(x: number, y: number, s = 1): Shape[] {
    const [c1, c2] = this.T.leaf;
    const out: Shape[] = [this.shadow(x, y + 1, 13 * s, 4.5 * s)];
    for (const [px, py, k] of this.potSpots(x, y, s)) {
      const r = 4.6 * s * k, cy = py - 12.5 * s * k;
      out.push(...this.pot(px, py, s * k));
      out.push(
        { d: `M${n(px - r * 1.1)} ${n(cy + r * 0.5)} Q${n(px - r * 1.2)} ${n(cy - r)} ${n(px)} ${n(cy - r * 1.1)} Q${n(px + r * 1.2)} ${n(cy - r)} ${n(px + r * 1.1)} ${n(cy + r * 0.5)} Z`, fill: c2 },
        { d: `M${n(px - r * 1.1)} ${n(cy + r * 0.5)} Q${n(px - r * 1.2)} ${n(cy - r)} ${n(px)} ${n(cy - r * 1.1)} Q${n(px - r * 0.3)} ${n(cy)} ${n(px)} ${n(cy + r * 0.5)} Z`, fill: c1 },
        { d: `M${n(px - r * 1.1)} ${n(cy + r * 0.5)} Q${n(px - r * 1.2)} ${n(cy - r)} ${n(px)} ${n(cy - r * 1.1)} Q${n(px + r * 1.2)} ${n(cy - r)} ${n(px + r * 1.1)} ${n(cy + r * 0.5)} Z`, ...this.st(0.7) },
      );
    }
    return out;
  }

  /** The cottage pots, planted with sunflowers: a tall stem and a yellow head in each, facing the light. */
  sunflowerPots(x: number, y: number, s = 1): Shape[] {
    const [c1] = this.T.leaf;
    const out: Shape[] = [this.shadow(x, y + 1, 13 * s, 4.5 * s)];
    for (const [px, py, k] of this.potSpots(x, y, s)) {
      const S = (v: number) => v * s * k;
      const top = py - S(28), hx = px - S(1.5);
      out.push(...this.pot(px, py, s * k));
      out.push(
        { d: `M${n(px)} ${n(py - S(10))} Q${n(px + S(1))} ${n(py - S(19))} ${n(hx)} ${n(top)}`, stroke: c1, width: 1.4 * s * k, round: true },
        { d: `M${n(px + S(0.5))} ${n(py - S(17))} q${n(S(5))} ${n(-S(1))} ${n(S(6))} ${n(-S(5))} q${n(-S(5))} 0 ${n(-S(6))} ${n(S(5))} z`, fill: c1, ...this.st(0.6) },
        { d: circleD(hx, top, S(5.4)), fill: 'isle-sunflower', ...this.st(0.8) },
        { d: circleD(hx, top, S(2.4)), fill: 'isle-shell-line', ...this.st(0.6) },
      );
    }
    return out;
  }

  /**
   * The bridge landing: a flat deck where the bridge to the next island starts (the world flight's
   * fireflies build the bridge itself), with a lantern on each inner corner. (x, y) is the deck's
   * centre; it runs ±0.3 of a tile along i and j. Its planks lie across, as the bridge's do; stone is four slabs.
   */
  landing(x: number, y: number, s = 1, kind: 'planks' | 'stone'): Shape[] {
    const P = (du: number, dv: number): string => `${n(x + (du - dv) * 20 * s)} ${n(y + (du + dv) * 10 * s)}`;
    const quad = (u0: number, u1: number, v0: number, v1: number) => `M${P(u0, v0)} L${P(u1, v0)} L${P(u1, v1)} L${P(u0, v1)} Z`;
    const R = 0.3, out: Shape[] = [];
    if (kind === 'planks') {
      for (let k = 0; k < 4; k++) {
        const v0 = -R + (2 * R * k) / 4, v1 = -R + (2 * R * (k + 0.86)) / 4;
        out.push({ d: quad(-R, R, v0, v1), fill: k % 2 ? 'isle-plank' : 'isle-plank-lo', stroke: 'isle-rope', width: 0.6 });
      }
    } else {
      for (const [u0, v0] of [[-R, -R], [0.02, -R], [-R, 0.02], [0.02, 0.02]] as const) {
        out.push({ d: quad(u0, u0 + R - 0.02, v0, v0 + R - 0.02), fill: (u0 + v0) % 2 ? this.T.kerb[0] : this.T.path, ...this.st(0.7) });
      }
    }
    // The lanterns stand on the corners away from the bridge, so the built bridge's own posts stay clear.
    for (const du of [-R, R]) {
      const [lx, ly] = [x + (du - R) * 20 * s, y + (du + R) * 10 * s];
      out.push(...this.lamp(lx, ly, s * 0.6));
    }
    return out;
  }

  lamp(x: number, y: number, s = 1): Shape[] {
    return [
      this.shadow(x, y, 5 * s, 2 * s),
      { glow: 'warm', cx: x, cy: y - 28 * s, rx: 18 * s, ry: 18 * s },
      { d: rectD(x - 2 * s, y - 24 * s, 4 * s, 24 * s), fill: this.T.path, ...this.st(0.8) },
      { d: rectD(x, y - 24 * s, 2 * s, 24 * s), fill: this.T.kerb[1], opacity: 0.6 },
      { d: circleD(x, y - 28.5 * s, 4.4 * s), fill: 'isle-glow', ...this.st(0.8) },
    ];
  }

  /** A standing stone: a chapter stone. `lit` gives it the gold glow of a finished chapter. */
  stone(x: number, y: number, s = 1, h = 22): Shape[] {
    const [L, R] = this.T.side;
    const H = h * s;
    const P = (a: number, b: number) => `${n(x + a * s)} ${n(y + b)}`;
    return [
      this.shadow(x, y, 7 * s, 2.5 * s),
      { d: `M${P(-5, -2 * s)} L${P(0, 0)} L${P(0, -H)} L${P(-4, -H + 2 * s)} Z`, fill: L, ...this.st(0.8) },
      { d: `M${P(0, 0)} L${P(5, -2 * s)} L${P(4, -H + 2 * s)} L${P(0, -H)} Z`, fill: R, ...this.st(0.8) },
      { d: `M${P(-4, -H + 2 * s)} L${P(0, -H - 2 * s)} L${P(4, -H + 2 * s)} L${P(0, -H)} Z`, fill: 'isle-light', opacity: 0.7, ...this.st(0.8) },
    ];
  }

  cottage(x: number, y: number, s = 1): Shape[] {
    const S = (v: number) => v * s;
    const st = this.st(1.1);
    const wall = `M${n(x - S(17))} ${n(y - S(30))} V${n(y - S(3))} A${n(S(17))} ${n(S(6))} 0 0 0 ${n(x + S(17))} ${n(y - S(3))} V${n(y - S(30))}`;
    const cap = `M${n(x - S(27))} ${n(y - S(28))} A${n(S(27))} ${n(S(24))} 0 0 1 ${n(x + S(27))} ${n(y - S(28))} Q${n(x)} ${n(y - S(21))} ${n(x - S(27))} ${n(y - S(28))} Z`;
    const out: Shape[] = [
      { glow: 'warm', cx: x, cy: y - S(14), rx: S(52), ry: S(34), opacity: 0.55 },
      this.shadow(x, y, S(24), S(8)),
      { d: `${wall} Z`, fill: 'isle-wall' },
      { d: `M${n(x + S(4))} ${n(y - S(30))} V${n(y + S(2.6))} A${n(S(17))} ${n(S(6))} 0 0 0 ${n(x + S(17))} ${n(y - S(3))} V${n(y - S(30))} Z`, fill: 'isle-wall-lo' },
      { d: wall, ...st },
      { d: `M${n(x - S(6))} ${n(y + S(2.4))} V${n(y - S(11))} A${n(S(5))} ${n(S(5))} 0 0 1 ${n(x + S(4))} ${n(y - S(11))} V${n(y + S(2.8))} Z`, fill: 'isle-glow-edge', ...st },
      { d: circleD(x - S(10.5), y - S(19), S(3.6)), fill: 'isle-glow-edge', ...st },
      { d: rectD(x + S(8), y - S(56), S(6), S(14)), fill: 'isle-chimney', ...st },
      { d: cap, fill: 'isle-cap-lo' },
      { d: `M${n(x - S(27))} ${n(y - S(28))} A${n(S(27))} ${n(S(24))} 0 0 1 ${n(x + S(1))} ${n(y - S(52))} Q${n(x - S(9))} ${n(y - S(38))} ${n(x - S(4))} ${n(y - S(23.5))} Q${n(x - S(16))} ${n(y - S(24.5))} ${n(x - S(27))} ${n(y - S(28))} Z`, fill: 'isle-cap' },
    ];
    for (const [dx, dy, r] of [[-15, -35, 3.4], [-3, -45, 3.8], [10, -36, 3.0], [19, -30, 2.2], [-20, -29, 2.0], [2, -31, 2.4]] as const) {
      out.push({ d: ellipseD(x + S(dx), y + S(dy), S(r), S(r * 0.78)), fill: 'isle-cap-spot' });
    }
    out.push({ d: cap, ...st });
    // Smoke from the chimney: drawn only by the scene, rising and fading.
    [0, -1.3, -2.6].forEach((delay, k) => {
      const motion: Motive = { kind: 'smoke', x: x + S(11), y: y - S(56), delay, group: k };
      out.push({ d: circleD(x + S(11), y - S(58), S(3.4)), fill: 'isle-smoke', motion });
    });
    return out;
  }

  gate(x: number, y: number, s = 1): Shape[] {
    const S = (v: number) => v * s;
    const out: Shape[] = [];
    for (const dx of [-14, 14]) {
      out.push({ d: rectD(x + S(dx) - S(3), y - S(30), S(6), S(30)), fill: this.T.path, ...this.st(0.9) });
      out.push({ d: rectD(x + S(dx), y - S(30), S(3), S(30)), fill: this.T.kerb[1], opacity: 0.55 });
    }
    out.push({
      d: `M${n(x - S(17))} ${n(y - S(29))} A${n(S(17))} ${n(S(15))} 0 0 1 ${n(x + S(17))} ${n(y - S(29))} L${n(x + S(11))} ${n(y - S(29))} A${n(S(11))} ${n(S(9))} 0 0 0 ${n(x - S(11))} ${n(y - S(29))} Z`,
      fill: this.T.path, ...this.st(0.9),
    });
    const blooms = [...this.T.bloom, this.T.bloom[0]];
    ([[-12, -40], [-4, -44], [6, -43], [13, -38]] as const).forEach(([dx, dy], k) => out.push({ d: circleD(x + S(dx), y + S(dy), S(2.5)), fill: blooms[k]!, ...this.st(0.5) }));
    return out;
  }

  /** The quiet nook's bench with the sleeping cat (the round 6 cat: ears behind the head). */
  bench(x: number, y: number): Shape[] {
    const T = this.T;
    const st = this.st(0.8);
    const P = (a: number, b: number) => `${n(x + a)} ${n(y + b)}`;
    return [
      this.shadow(x, y, 13, 4),
      { d: `M${P(-14, -8)} L${P(0, -1)} L${P(14, -8)} L${P(0, -15)} Z`, fill: T.kerb[0], ...st },
      { d: `M${P(-14, -8)} L${P(0, -1)} V${n(y + 2)} L${P(-14, -5)} Z`, fill: T.side[0], ...st },
      { d: `M${P(0, -1)} L${P(14, -8)} V${n(y - 5)} L${P(0, 2)} Z`, fill: T.side[1], ...st },
      { d: ellipseD(x - 1, y - 12, 7.5, 4), fill: 'isle-cat-lo', ...st },
      { d: `M${P(-11.6, -14.6)} Q${P(-11.9, -19.4)} ${P(-11.0, -19.6)} Q${P(-9.6, -18.2)} ${P(-8.9, -16.6)} Z`, fill: 'isle-cat', ...st },
      { d: `M${P(-7.6, -16.6)} Q${P(-6.6, -19.6)} ${P(-5.6, -19.2)} Q${P(-5.0, -17.0)} ${P(-5.0, -14.8)} Z`, fill: 'isle-cat', ...st },
      { d: `M${P(-11.1, -16.0)} L${P(-10.9, -18.3)} L${P(-9.9, -16.9)} Z M${P(-6.9, -16.6)} L${P(-6.0, -18.4)} L${P(-5.7, -16.2)} Z`, fill: 'isle-cat-ear' },
      { d: circleD(x - 8.3, y - 13.6, 3.6), fill: 'isle-cat', ...st },
      { d: `M${P(-10.1, -13.4)} q0.7 0.6 1.4 0 M${P(-7.7, -13.4)} q0.7 0.6 1.4 0`, stroke: T.line, width: 0.5, round: true },
      { d: `M${P(5.8, -11.5)} q4 -0.5 3.2 -4`, stroke: 'isle-cat-lo', width: 2, round: true },
    ];
  }

  // ------------------------------------------------------------ the small pieces (whimsy.py), inked

  frogPad(x: number, y: number, s = 1): Shape[] {
    const S = (v: number) => v * s;
    const ink = (w: number) => ({ stroke: 'isle-ink', width: w });
    const hop: Motive = { kind: 'hop', x, y, delay: 0, group: 0 };
    return [
      { d: `M${n(x)} ${n(y)} m${n(S(10))} 0 a${n(S(10))} ${n(S(4.5))} 0 1 1 ${n(-S(3))} ${n(-S(3.2))} L${n(x)} ${n(y)} Z`, fill: 'isle-pad', ...ink(0.8) },
      { d: ellipseD(x - S(1), y - S(3), S(5), S(3.6)), fill: 'isle-frog', ...ink(0.8), motion: hop },
      { d: circleD(x - S(4), y - S(6.5), S(1.9)), fill: 'isle-frog-eye', ...ink(0.7), motion: hop },
      { d: circleD(x + S(1.5), y - S(6.5), S(1.9)), fill: 'isle-frog-eye', ...ink(0.7), motion: hop },
      { d: circleD(x - S(4), y - S(6.7), S(0.8)), fill: 'isle-ink', motion: hop },
      { d: circleD(x + S(1.5), y - S(6.7), S(0.8)), fill: 'isle-ink', motion: hop },
      { d: `M${n(x - S(4))} ${n(y - S(3))} q${n(S(2.7))} ${n(S(1.6))} ${n(S(5.4))} 0`, ...ink(0.6), motion: hop },
    ];
  }

  lily(x: number, y: number, s = 1, flower = false): Shape[] {
    const out: Shape[] = [
      { d: `M${n(x)} ${n(y)} m${n(6 * s)} 0 a${n(6 * s)} ${n(2.8 * s)} 0 1 1 ${n(-2 * s)} ${n(-2 * s)} L${n(x)} ${n(y)} Z`, fill: 'isle-pad', stroke: 'isle-ink', width: 0.6 },
    ];
    if (flower) {
      // The boards' rose symbol (20 x 20), set in a 6s box above the pad.
      const k = (6 * s) / 20, x0 = x - 3 * s, y0 = y - 5 * s;
      const q = (v: number) => n(v * k);
      out.push(
        { d: circleD(x0 + 10 * k, y0 + 10 * k, 8 * k), fill: 'isle-lantern-1', stroke: 'isle-ink', width: +(1.3 * k).toFixed(2) },
        { d: `M${n(x0 + 10 * k)} ${n(y0 + 10 * k)} m${q(-1)} 0 a${q(1.5)} ${q(1.5)} 0 1 1 ${q(2.5)} ${q(1.2)} a${q(3)} ${q(3)} 0 1 1 ${q(-4.6)} ${q(-2.6)} a${q(4.6)} ${q(4.6)} 0 1 1 ${q(6.8)} ${q(4.4)}`,
          stroke: 'isle-rose-swirl', width: +(1.2 * k).toFixed(2), round: true },
      );
    }
    return out;
  }

  snail(x: number, y: number, s = 1): Shape[] {
    const S = (v: number) => v * s;
    return [
      { d: `M${n(x - S(7))} ${n(y)} H${n(x + S(4))} q${n(S(3))} 0 ${n(S(3))} ${n(-S(3))}`, fill: 'isle-snail', stroke: 'isle-ink', width: 0.7 },
      { d: `M${n(x + S(6))} ${n(y - S(3))} l${n(S(1))} ${n(-S(3))} M${n(x + S(7))} ${n(y - S(3))} l${n(S(2.4))} ${n(-S(2.4))}`, stroke: 'isle-ink', width: 0.6 },
      { d: circleD(x - S(1.5), y - S(4), S(4.2)), fill: 'isle-shell', stroke: 'isle-ink', width: 0.8 },
      { d: `M${n(x - S(1.5))} ${n(y - S(4))} m${n(-S(0.8))} 0 a${n(S(1))} ${n(S(1))} 0 1 1 ${n(S(1.6))} ${n(S(0.8))} a${n(S(2.2))} ${n(S(2.2))} 0 1 1 ${n(-S(3))} ${n(-S(1.8))}`, stroke: 'isle-shell-line', width: 0.8 },
    ];
  }

  /** Paper lanterns on a sagging string between (x1, y1) and (x2, y2); each lantern sways. */
  lanternString(x1: number, y1: number, x2: number, y2: number, sag = 16, count = 6): Shape[] {
    const cols = ['isle-lantern-1', 'isle-lantern-2', 'isle-lantern-3', 'isle-lantern-4', 'isle-lantern-5'];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag * 2;
    const out: Shape[] = [{ d: `M${n(x1)} ${n(y1)} Q${n(mx)} ${n(my)} ${n(x2)} ${n(y2)}`, stroke: 'isle-ink', width: 0.9 }];
    for (let k = 0; k < count; k++) {
      const t = (k + 1) / (count + 1);
      const x = (1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2;
      const y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2;
      const motion: Motive = { kind: 'sway', x, y, delay: -k * 0.4, group: k };
      out.push(
        { glow: 'mote', cx: x, cy: y + 5, rx: 9, ry: 9, opacity: 0.55, motion },
        { d: `M${n(x)} ${n(y)} v1.5`, stroke: 'isle-ink', width: 0.8, motion },
        { d: ellipseD(x, y + 5, 3.4, 4.2), fill: cols[k % cols.length]!, stroke: 'isle-ink', width: 0.8, motion },
        { d: `M${n(x - 2.6)} ${n(y + 5)} h5.2`, stroke: 'isle-ink', width: 0.4, opacity: 0.6, motion },
      );
    }
    return out;
  }

  /** A firefly: a warm glow round a bright mote. */
  firefly(x: number, y: number, s = 1): Shape[] {
    return [{ glow: 'mote', cx: x, cy: y, rx: 9 * s, ry: 9 * s }, { d: circleD(x, y, 2 * s), fill: 'isle-mote' }];
  }
}

