/**
 * The kit's pieces as shapes: a port of `Props` in `art/island/geo2.py` and the small pieces in
 * `whimsy.py`, with colours as token names. Light comes from the upper left: each shape has a lit
 * half and a shaded half. Every function takes the point the piece stands on and a scale.
 */

import { circleD, ellipseD, n, polyD, rectD } from './paint.ts';
import type { Motive, Shape, Token } from './paint.ts';
import type { StoneState } from './fit.ts';
import type { Theme } from './theme.ts';

/**
 * The chapter stone's lantern, in frame pixels at the fitted zoom: its scale over the kit's unit,
 * its height to the roof's peak, and the middle of its window's left pane (from the foot) where the
 * stone's button sets the chapter's number, which leans with the pane.
 */
export const LANTERN = { scale: 1.35, top: 51, window: { x: -4.7, y: -28.4 } } as const;

/** Where a fruit tree's fruit hangs, by its variant: offsets from the crown's centre at scale 1. */
const FRUIT_HANGS = [
  [[-6, -3], [4, 5], [-2, 7], [7, -6]],
  [[-5, 4], [2, -6], [7, 2], [-1, 8], [-7, -4]],
  [[-3, -7], [6, -1], [-7, 3], [2, 6]],
] as const;

/** A point on a tile's top, `du` and `dv` along i and j from where a piece stands (a tile is 40 x 20 at scale 1). */
const iso = (x: number, y: number, s: number) => (du: number, dv: number): [number, number] => [x + (du - dv) * 20 * s, y + (du + dv) * 10 * s];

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

  /** A ball of leaves lit from the left: the shaded ball, its lit half, its outline (`width`). */
  litBall(cx: number, cy: number, rx: number, ry = rx, width = 1): Shape[] {
    const [c1, c2] = this.T.leaf;
    return [
      { d: ellipseD(cx, cy, rx, ry), fill: c2 },
      { d: `M${n(cx)} ${n(cy - ry)} A${n(rx)} ${n(ry)} 0 0 0 ${n(cx)} ${n(cy + ry)} A${n(rx * 0.55)} ${n(ry)} 0 0 1 ${n(cx)} ${n(cy - ry)} Z`, fill: c1 },
      { d: ellipseD(cx, cy, rx, ry), ...this.st(width) },
    ];
  }

  /**
   * A round-crowned tree, with fruit if given. `variant` picks a crown (round, oval, or a cloud of
   * three lobes) and where the fruit hangs, so a row of fruit trees isn't one tree copied; none draws
   * the boards' round tree. Every crown keeps the round one's top and width, so the placement rules
   * size them all alike.
   */
  sphereTree(x: number, y: number, s = 1, fruit?: Token, variant?: number): Shape[] {
    const R = 13 * s;
    const [c1, c2] = this.T.leaf;
    const cy = y - 16 * s - R + 3 * s;
    const crown = (variant ?? 0) % 3;
    const out: Shape[] = [
      this.shadow(x, y, 11 * s, 4.5 * s),
      { d: `M${n(x - 1.8 * s)} ${n(y)} V${n(y - 16 * s)} H${n(x + 1.8 * s)} V${n(y)} Z`, fill: this.T.side[1], ...this.st() },
    ];
    if (crown === 2) {
      // A cloud: two low lobes and a high one, the left lit, each outlined (the kit's lobed hedges).
      const r = 8.5 * s;
      for (const [dx, dy, fill] of [[0, -R + r, c2], [5 * s, 3 * s, c2], [-5 * s, 3 * s, c1]] as const) {
        out.push({ d: circleD(x + dx, cy + dy, r), fill, ...this.st() });
      }
    } else {
      // Round, or an oval a little narrower and hung lower (its top stays where the round one's is).
      out.push(...(crown === 1 ? this.litBall(x, cy + 1.5 * s, R * 0.85, R) : this.litBall(x, cy, R)));
    }
    if (fruit) {
      const hang = variant === undefined ? FRUIT_HANGS[0] : FRUIT_HANGS[Math.floor(variant / 3) % 3]!;
      for (const [dx, dy] of hang) out.push({ d: circleD(x + dx * s, cy + dy * s, 2 * s), fill: fruit, ...this.st(0.6) });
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
    return [
      this.shadow(x, y, 8 * s, 3.2 * s),
      { d: `M${n(x - 1.5 * s)} ${n(y)} V${n(y - 30 * s)} H${n(x + 1.5 * s)} V${n(y)} Z`, fill: this.T.side[1], ...this.st() },
      ...this.litBall(x, y - 13 * s, 7.5 * s),
      ...this.litBall(x, y - 31 * s, 6 * s),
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
  landing(x: number, y: number, s = 1, kind: 'planks' | 'stone', turn = false): Shape[] {
    // Turned, the bridge leaves along i: u and v swap.
    const at = iso(x, y, s);
    const pt = (du: number, dv: number) => (turn ? at(dv, du) : at(du, dv));
    const P = (du: number, dv: number): string => pt(du, dv).map(n).join(' ');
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
      const [lx, ly] = pt(du, R);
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

  /**
   * A chapter stone: a pale stone lantern under a plum roof (B7), its window gold when the chapter is
   * done, warm for the next one, plum ahead. The window's left pane takes the chapter's number (the
   * stone's button sets it there, from `LANTERN.window`).
   */
  lantern(x: number, y: number, state: StoneState): Shape[] {
    const L = LANTERN.scale, P = (a: number, b: number) => `${n(x + a * L)} ${n(y + b * L)}`;
    const win = state === 'lit' ? 'gold' : state === 'current' ? 'isle-glow-edge' : 'isle-plum';
    const st = this.st(0.8);
    return [
      this.shadow(x, y, 7.5 * L, 2.6 * L),
      { d: `M${P(-3.5, -1.5)} L${P(0, 0)} L${P(0, -13)} L${P(-3.5, -14.5)} Z`, fill: 'isle-stone', ...st },
      { d: `M${P(0, 0)} L${P(3.5, -1.5)} L${P(3.5, -14.5)} L${P(0, -13)} Z`, fill: 'isle-stone-lo', ...st },
      { d: `M${P(-7, -15.5)} L${P(0, -12)} L${P(0, -26)} L${P(-7, -29.5)} Z`, fill: 'isle-stone', ...st },
      { d: `M${P(0, -12)} L${P(7, -15.5)} L${P(7, -29.5)} L${P(0, -26)} Z`, fill: 'isle-stone-lo', ...st },
      { d: `M${P(-5.8, -16.8)} L${P(-1.2, -14.5)} L${P(-1.2, -25)} L${P(-5.8, -27.3)} Z`, fill: win, opacity: state === 'current' ? 0.7 : 1 },
      { d: `M${P(1.2, -14.5)} L${P(5.8, -16.8)} L${P(5.8, -27.3)} L${P(1.2, -25)} Z`, fill: win, opacity: state === 'current' ? 0.5 : 0.85 },
      { d: `M${P(-9.5, -29)} L${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'isle-roof' },
      { d: `M${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'isle-roof-lo' },
      { d: `M${P(-9.5, -29)} L${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, ...st },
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

  /** The Orchard's hero: a big old fruit tree with a swing, spanning its 2 x 2 terrace. */
  swingTree(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w);
    const S = (v: number) => v * s;
    const out: Shape[] = [{ glow: 'warm', cx: x + S(20), cy: y - S(14), rx: S(40), ry: S(20), opacity: 0.35 }, this.shadow(x, y, S(30), S(10))];
    out.push({ d: `M${n(x - S(7))} ${n(y)} Q${n(x - S(5))} ${n(y - S(18))} ${n(x - S(10))} ${n(y - S(34))} L${n(x - S(4))} ${n(y - S(36))} Q${n(x)} ${n(y - S(26))} ${n(x + S(4))} ${n(y - S(36))} L${n(x + S(10))} ${n(y - S(33))} Q${n(x + S(5))} ${n(y - S(18))} ${n(x + S(7))} ${n(y)} Z`, fill: T.side[1], ...st(1.1) });
    out.push({ d: `M${n(x - S(2))} ${n(y - S(4))} Q${n(x - S(1))} ${n(y - S(18))} ${n(x - S(6))} ${n(y - S(32))}`, stroke: T.side[0], width: 1.4 * s, opacity: 0.8 });
    out.push({ d: `M${n(x + S(6))} ${n(y - S(34))} Q${n(x + S(22))} ${n(y - S(38))} ${n(x + S(34))} ${n(y - S(33))}`, stroke: T.side[1], width: 4 * s, round: true });
    for (const dx of [24, 32]) out.push({ d: `M${n(x + S(dx))} ${n(y - S(35))} L${n(x + S(dx - 1))} ${n(y - S(9))}`, stroke: 'isle-rope', width: 0.9 });
    out.push({ d: rectD(x + S(21), y - S(10), S(13), S(2.6)), fill: 'isle-plank', ...st(0.7) });
    for (const [dx, dy, r] of [[-16, -48, 17], [16, -50, 18], [0, -62, 20]] as const) {
      out.push(...this.litBall(x + S(dx), y + S(dy), S(r), S(r), 1.1));
    }
    for (const [dx, dy, k] of [[-22, -50, 0], [-8, -66, 1], [10, -58, 0], [22, -44, 2], [2, -46, 1], [-14, -38, 2], [16, -70, 0], [28, -56, 1]] as const) {
      out.push({ d: circleD(x + S(dx), y + S(dy), S(2.6)), fill: T.bloom[k], ...st(0.6) });
    }
    out.push({ d: `M${n(x - S(22))} ${n(y - S(4))} h${n(S(9))} l${n(-S(1.2))} ${n(S(5))} h${n(-S(6.6))} Z`, fill: 'isle-plank', ...st(0.7) });
    for (const dx of [-20, -17, -14.5]) out.push({ d: circleD(x + S(dx), y - S(5), S(1.8)), fill: T.bloom[0], ...st(0.5) });
    return out;
  }

  /** The windmill (a wonder): a white tower under a red cap, four sails. */
  windmill(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const out: Shape[] = [{ glow: 'warm', cx: x, cy: y - S(12), rx: S(30), ry: S(18), opacity: 0.35 }, this.shadow(x, y, S(15), S(5))];
    const body = `M${n(x - S(11))} ${n(y - S(2))} L${n(x - S(7))} ${n(y - S(46))} L${n(x + S(7))} ${n(y - S(46))} L${n(x + S(11))} ${n(y - S(2))} A${n(S(11))} ${n(S(4))} 0 0 1 ${n(x - S(11))} ${n(y - S(2))} Z`;
    out.push({ d: body, fill: 'isle-wall' });
    out.push({ d: `M${n(x + S(2))} ${n(y - S(46))} L${n(x + S(7))} ${n(y - S(46))} L${n(x + S(11))} ${n(y - S(2))} A${n(S(11))} ${n(S(4))} 0 0 1 ${n(x + S(3))} ${n(y + S(2))} Z`, fill: 'isle-wall-lo' });
    out.push({ d: body, ...st(1.1) });
    out.push({ d: `M${n(x - S(3.5))} ${n(y + S(1.6))} V${n(y - S(8))} A${n(S(3.5))} ${n(S(3.5))} 0 0 1 ${n(x + S(3.5))} ${n(y - S(8))} V${n(y + S(1.8))} Z`, fill: 'isle-glow-edge', ...st(0.9) });
    out.push({ d: circleD(x - S(1.5), y - S(28), S(2.6)), fill: 'isle-glow-edge', ...st(0.8) });
    out.push({ d: `M${n(x - S(10))} ${n(y - S(45))} L${n(x)} ${n(y - S(60))} L${n(x + S(10))} ${n(y - S(45))} Q${n(x)} ${n(y - S(41))} ${n(x - S(10))} ${n(y - S(45))} Z`, fill: T.bloom[2], ...st(1.1) });
    const hx = x + S(1), hy = y - S(48);
    for (const a of [0.35, 0.35 + Math.PI / 2, 0.35 + Math.PI, 0.35 + 1.5 * Math.PI]) {
      const ux = Math.cos(a), uy = Math.sin(a) * 0.9, px = -uy, py = ux;
      const p = (l: number, w: number): [number, number] => [hx + ux * S(l) + px * S(w), hy + uy * S(l) + py * S(w)];
      out.push({ d: polyD([p(6, -1), p(30, -1), p(30, 6), p(8, 6)]), fill: T.path, opacity: 0.95, ...st(0.8) });
      out.push({ d: `M${n(p(4, 0)[0])} ${n(p(4, 0)[1])} L${n(p(31, 0)[0])} ${n(p(31, 0)[1])}`, stroke: 'isle-plank-lo', width: 1.5 * s, round: true });
    }
    out.push({ d: circleD(hx, hy, S(2.4)), fill: 'isle-plank-lo', ...st(0.8) });
    return out;
  }

  /** The cider press (a wonder): a little timber press-house, its door glowing, barrels outside. */
  ciderPress(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const P = (a: number, b: number) => `${n(x + S(a))} ${n(y + S(b))}`;
    const out: Shape[] = [{ glow: 'warm', cx: x, cy: y - S(10), rx: S(34), ry: S(20), opacity: 0.4 }, this.shadow(x, y, S(20), S(7))];
    out.push({ d: `M${P(-17, -7)} L${P(0, 2)} L${P(0, -16)} L${P(-17, -25)} Z`, fill: T.bloom[2], ...st(1) });
    out.push({ d: `M${P(0, 2)} L${P(16, -6)} L${P(16, -24)} L${P(0, -16)} Z`, fill: T.arch, ...st(1) });
    out.push({ d: `M${P(-19, -24)} L${P(-9, -38)} L${P(9, -29)} L${P(0, -15)} Z`, fill: 'isle-plank', ...st(1) });
    out.push({ d: `M${P(0, -15)} L${P(9, -29)} L${P(18, -23)} L${P(16, -6)} L${P(16, -24)} Z`, fill: 'isle-plank-lo', ...st(1) });
    out.push({ d: `M${P(-12, -4)} L${P(-5, -1)} L${P(-5, -13)} L${P(-12, -17)} Z`, fill: 'isle-glow-edge', ...st(0.8) });
    out.push({ d: `M${P(6, -9)} L${P(11, -12)} L${P(11, -17)} L${P(6, -14)} Z`, fill: 'isle-glow-edge', ...st(0.7) });
    for (const [dx, dy] of [[-23, -1], [-19, 3]] as const) {
      out.push({ d: ellipseD(x + S(dx), y + S(dy) - S(4), S(3.4), S(4.6)), fill: 'isle-plank', ...st(0.8) });
      out.push({ d: `M${n(x + S(dx - 3.4))} ${n(y + S(dy) - S(4))} h${n(S(6.8))}`, stroke: 'isle-rope', width: 0.8 });
    }
    return out;
  }

  /** The old well: a round stone well under a little roof, with its bucket. */
  well(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const out: Shape[] = [this.shadow(x, y, S(13), S(5))];
    const ry = S(4.5), rx = S(10), top = y - S(10);
    out.push({ d: `M${n(x - rx)} ${n(top)} V${n(y)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(y)} V${n(top)} Z`, fill: T.path, ...st(1) });
    out.push({ d: `M${n(x + S(2))} ${n(top + ry)} V${n(y + ry)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(y)} V${n(top)} Z`, fill: T.kerb[1], opacity: 0.55 });
    for (const yy of [y - S(4), y - S(7.5)]) out.push({ d: `M${n(x - rx)} ${n(yy)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(yy)}`, stroke: T.line, width: 0.6, opacity: 0.6 });
    out.push({ d: ellipseD(x, top, rx, ry), fill: T.kerb[0], ...st(1) });
    out.push({ d: ellipseD(x, top + S(0.6), rx * 0.7, ry * 0.62), fill: T.water, ...st(0.6) });
    for (const dx of [-8.5, 8.5]) out.push({ d: rectD(x + S(dx) - S(1.2), y - S(30), S(2.4), S(20)), fill: 'isle-plank-lo', ...st(0.7) });
    out.push({ d: `M${n(x - S(13))} ${n(y - S(27))} L${n(x)} ${n(y - S(38))} L${n(x + S(13))} ${n(y - S(27))} Z`, fill: T.bloom[2], ...st(1) });
    out.push({ d: `M${n(x)} ${n(y - S(28))} V${n(y - S(18))}`, stroke: 'isle-rope', width: 0.8 });
    out.push({ d: `M${n(x - S(2.6))} ${n(y - S(18))} h${n(S(5.2))} l${n(-S(0.8))} ${n(S(4))} h${n(-S(3.6))} Z`, fill: 'isle-plank', ...st(0.6) });
    return out;
  }

  /** Beehives: two straw skeps on a low bench, a bee or two about. */
  hives(x: number, y: number, s = 1): Shape[] {
    const st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const out: Shape[] = [this.shadow(x, y, S(15), S(5))];
    out.push({ d: polyD([[x - S(15), y - S(4)], [x + S(15), y - S(4)], [x + S(15), y - S(1)], [x - S(15), y - S(1)]]), fill: 'isle-plank-lo', ...st(0.7) });
    for (const dx of [-7, 7]) {
      const cx = x + S(dx), base = y - S(4);
      const body = `M${n(cx - S(7))} ${n(base)} Q${n(cx - S(8))} ${n(base - S(15))} ${n(cx)} ${n(base - S(16))} Q${n(cx + S(8))} ${n(base - S(15))} ${n(cx + S(7))} ${n(base)} Z`;
      out.push({ d: body, fill: 'isle-sunflower' });
      out.push({ d: `M${n(cx + S(1))} ${n(base - S(16))} Q${n(cx + S(8))} ${n(base - S(15))} ${n(cx + S(7))} ${n(base)} H${n(cx + S(1))} Z`, fill: 'isle-plank', opacity: 0.6 });
      for (const k of [4, 8, 12]) out.push({ d: `M${n(cx - S(7.4 - k * 0.2))} ${n(base - S(k))} Q${n(cx)} ${n(base - S(k - 1.6))} ${n(cx + S(7.4 - k * 0.2))} ${n(base - S(k))}`, stroke: this.T.line, width: 0.6, opacity: 0.55 });
      out.push({ d: body, ...st(0.9) });
      out.push({ d: ellipseD(cx, base - S(2.6), S(1.8), S(1.4)), fill: 'isle-ink' });
    }
    for (const [dx, dy] of [[-12, -24], [10, -27]] as const) out.push({ d: circleD(x + S(dx), y + S(dy), S(1.3)), fill: 'isle-sunflower', ...st(0.5) });
    return out;
  }

  /** A scarecrow in a patched coat and a straw hat. */
  scarecrow(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    return [
      this.shadow(x, y, S(9), S(3)),
      { d: rectD(x - S(1.2), y - S(36), S(2.4), S(36)), fill: 'isle-plank-lo', ...st(0.7) },
      { d: rectD(x - S(13), y - S(29), S(26), S(2.2)), fill: 'isle-plank-lo', ...st(0.7) },
      { d: `M${n(x - S(8))} ${n(y - S(29))} L${n(x + S(8))} ${n(y - S(29))} L${n(x + S(6))} ${n(y - S(14))} L${n(x - S(6))} ${n(y - S(14))} Z`, fill: T.arch, ...st(0.9) },
      { d: rectD(x - S(4), y - S(24), S(4), S(4)), fill: T.bloom[1], ...st(0.5) },
      { d: circleD(x, y - S(34), S(4.6)), fill: 'isle-sunflower', ...st(0.9) },
      { d: `M${n(x - S(9))} ${n(y - S(37))} Q${n(x)} ${n(y - S(40))} ${n(x + S(9))} ${n(y - S(37))} L${n(x + S(4))} ${n(y - S(38))} L${n(x + S(2))} ${n(y - S(45))} L${n(x - S(3))} ${n(y - S(44))} L${n(x - S(4))} ${n(y - S(38))} Z`, fill: 'isle-plank', ...st(0.9) },
      { d: circleD(x - S(1.6), y - S(34), S(0.8)), fill: 'isle-ink' },
      { d: circleD(x + S(1.8), y - S(34), S(0.8)), fill: 'isle-ink' },
    ];
  }

  /** An apple cart: a box on two wheels, heaped with fruit. */
  cart(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const p = iso(x, y, s);
    const out: Shape[] = [this.shadow(x, y + S(1), S(15), S(5))];
    const top = (du: number, dv: number, z: number) => { const [a, b] = p(du, dv); return [a, b - S(z)] as [number, number]; };
    out.push({ d: polyD([top(-0.35, 0.2, 6), top(0.35, 0.2, 6), top(0.35, 0.2, 14), top(-0.35, 0.2, 14)]), fill: 'isle-plank', ...st(0.8) });
    out.push({ d: polyD([top(0.35, -0.2, 6), top(0.35, 0.2, 6), top(0.35, 0.2, 14), top(0.35, -0.2, 14)]), fill: 'isle-plank-lo', ...st(0.8) });
    for (const [du, dv, k] of [[-0.2, 0, 0], [0, -0.05, 2], [0.2, 0.05, 0], [-0.05, 0.12, 1], [0.12, -0.12, 2], [-0.18, -0.1, 1]] as const) {
      const [fx, fy] = top(du, dv, 16);
      out.push({ d: circleD(fx, fy, S(2.6)), fill: T.bloom[k], ...st(0.6) });
    }
    const [wx, wy] = top(-0.1, 0.2, 5);
    out.push({ d: circleD(wx, wy, S(5)), fill: 'isle-plank-lo', ...st(0.8) }, { d: circleD(wx, wy, S(1.2)), fill: T.line });
    const [hx, hy] = top(-0.35, -0.05, 10);
    out.push({ d: `M${n(hx)} ${n(hy)} L${n(hx - S(9))} ${n(hy + S(4))}`, stroke: 'isle-plank-lo', width: 1.6 * s, round: true });
    return out;
  }

  /** A grape arbor: two posts and a beam under a leafy roof, grapes hanging. */
  arbor(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const [c1, c2] = T.leaf;
    const p = iso(x, y, s);
    const out: Shape[] = [this.shadow(x, y, S(14), S(5))];
    const [ax, ay] = p(-0.32, 0.3), [bx, by] = p(0.3, -0.32);
    for (const [px, py] of [[ax, ay], [bx, by]] as const) out.push({ d: rectD(px - S(1.4), py - S(30), S(2.8), S(30)), fill: 'isle-plank', ...st(0.8) });
    out.push({ d: `M${n(ax - S(3))} ${n(ay - S(29))} L${n(bx + S(3))} ${n(by - S(29))}`, stroke: 'isle-plank-lo', width: 2.6 * s, round: true });
    const leaf = `M${n(ax - S(8))} ${n(ay - S(28))} Q${n(ax - S(6))} ${n(ay - S(42))} ${n((ax + bx) / 2)} ${n((ay + by) / 2 - S(42))} Q${n(bx + S(8))} ${n(by - S(42))} ${n(bx + S(8))} ${n(by - S(28))} Q${n((ax + bx) / 2)} ${n((ay + by) / 2 - S(24))} ${n(ax - S(8))} ${n(ay - S(28))} Z`;
    out.push({ d: leaf, fill: c2 }, { d: leaf, fill: c1, opacity: 0.5 }, { d: leaf, ...st(1) });
    for (const t of [0.2, 0.55, 0.85]) {
      const gx = ax + (bx - ax) * t, gy = ay + (by - ay) * t - S(26);
      for (const [dx, dy] of [[0, 0], [-1.8, -2.4], [1.8, -2.4], [0, -4.6]] as const) out.push({ d: circleD(gx + S(dx), gy - S(dy) + S(2), S(1.6)), fill: 'isle-plum', ...st(0.4) });
    }
    return out;
  }

  /** A picnic: a checked blanket on the grass, a basket and a pie. */
  picnic(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const p = iso(x, y, s);
    const R = 0.34, out: Shape[] = [];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const u0 = -R + (2 * R * a) / 3, v0 = -R + (2 * R * b) / 3, d = (2 * R) / 3;
      out.push({ d: polyD([p(u0, v0), p(u0 + d, v0), p(u0 + d, v0 + d), p(u0, v0 + d)]), fill: (a + b) % 2 ? T.bloom[2] : T.path });
    }
    out.push({ d: polyD([p(-R, -R), p(R, -R), p(R, R), p(-R, R)]), ...st(0.8) });
    const [bx, by] = p(-0.12, -0.1);
    out.push({ d: `M${n(bx - S(6))} ${n(by - S(7))} L${n(bx + S(6))} ${n(by - S(7))} L${n(bx + S(5))} ${n(by)} L${n(bx - S(5))} ${n(by)} Z`, fill: 'isle-plank', ...st(0.8) });
    out.push({ d: `M${n(bx - S(5))} ${n(by - S(7))} Q${n(bx)} ${n(by - S(15))} ${n(bx + S(5))} ${n(by - S(7))}`, stroke: 'isle-plank-lo', width: 1.2 * s });
    const [px, py] = p(0.15, 0.12);
    out.push({ d: ellipseD(px, py - S(1.5), S(5), S(2.4)), fill: 'isle-sunflower', ...st(0.7) });
    out.push({ d: ellipseD(px, py - S(2.6), S(3.4), S(1.4)), fill: T.bloom[0] });
    return out;
  }

  /** A run of picket fence along a tile's front left edge. */
  fence(x: number, y: number, s = 1): Shape[] {
    const T = this.T, st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const p = iso(x, y, s);
    const out: Shape[] = [];
    const [ax, ay] = p(-0.45, 0.4), [bx, by] = p(0.45, 0.4);
    for (const h of [6, 11]) out.push({ d: `M${n(ax)} ${n(ay - S(h))} L${n(bx)} ${n(by - S(h))}`, stroke: T.path, width: 1.8 * s, round: true }, { d: `M${n(ax)} ${n(ay - S(h))} L${n(bx)} ${n(by - S(h))}`, stroke: T.line, width: 0.5, opacity: 0.5 });
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, fx = ax + (bx - ax) * t, fy = ay + (by - ay) * t;
      out.push({ d: `M${n(fx - S(1.6))} ${n(fy)} V${n(fy - S(13))} L${n(fx)} ${n(fy - S(15))} L${n(fx + S(1.6))} ${n(fy - S(13))} V${n(fy)} Z`, fill: T.path, ...st(0.6) });
    }
    return out;
  }

  /** The hedgehog at the burrow door: the Orchard's friend, peeking out. */
  hedgehog(x: number, y: number, s = 1): Shape[] {
    const st = (w = 1) => this.st(w), S = (v: number) => v * s;
    const body = `M${n(x - S(7))} ${n(y)} Q${n(x - S(8))} ${n(y - S(9))} ${n(x)} ${n(y - S(9))} Q${n(x + S(6))} ${n(y - S(8))} ${n(x + S(8))} ${n(y - S(2))} L${n(x + S(11))} ${n(y - S(1))} Q${n(x + S(9))} ${n(y + S(1))} ${n(x + S(5))} ${n(y)} Z`;
    const out: Shape[] = [this.shadow(x, y, S(9), S(2.6))];
    out.push({ d: body, fill: 'isle-plank-lo' });
    for (const [dx, dy] of [[-5, -6], [-2, -8], [1.5, -8.4], [4.5, -7], [-6, -3]] as const) out.push({ d: `M${n(x + S(dx))} ${n(y + S(dy))} l${n(-S(1.5))} ${n(-S(2.6))}`, stroke: this.T.line, width: 0.7, opacity: 0.7 });
    out.push({ d: body, ...st(0.8) });
    out.push({ d: circleD(x + S(6), y - S(4.4), S(0.9)), fill: 'isle-ink' }, { d: circleD(x + S(11), y - S(1.2), S(1)), fill: 'isle-ink' });
    return out;
  }

  /** Harvest bunting: triangle flags strung between two trees (the lantern string's place). */
  bunting(x1: number, y1: number, x2: number, y2: number, sag = 12, count = 9): Shape[] {
    const T = this.T;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
    const at = (t: number): [number, number] => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2];
    const out: Shape[] = [{ d: `M${n(x1)} ${n(y1)} Q${n(mx)} ${n(my)} ${n(x2)} ${n(y2)}`, stroke: 'isle-rope', width: 0.8 }];
    const cols = [T.bloom[0], T.path, T.bloom[1], 'isle-lantern-4', T.bloom[2]];
    for (let k = 0; k < count; k++) {
      const a = at((k + 0.25) / count), b = at((k + 0.75) / count);
      out.push({ d: polyD([a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6]]), fill: cols[k % cols.length]!, ...this.st(0.5) });
    }
    return out;
  }

  /** A firefly: a warm glow round a bright mote. */
  firefly(x: number, y: number, s = 1): Shape[] {
    return [{ glow: 'mote', cx: x, cy: y, rx: 9 * s, ry: 9 * s }, { d: circleD(x, y, 2 * s), fill: 'isle-mote' }];
  }
}

