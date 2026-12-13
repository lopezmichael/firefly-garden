/**
 * The island's ground: tiles, terrace walls with their doors, windows and arches, the tapering
 * plinth, stairs, pools, beds and the waterfall. A port of `Geo` in `art/island/geo2.py` (the
 * prototype that drew the boards), with colours as token names. Geometry:
 * docs/design/garden-worlds.md section 2.
 */

import type { FaceKind, Side, Stair, Tile } from '../../state/island/types.ts';
import { lineD, n, polyD } from './paint.ts';
import type { Pt, Shape, Token } from './paint.ts';
import type { Theme } from './theme.ts';

export const TILE_W = 40;
export const TILE_H = 20;
/** The depth of the ground slab under the lowest tiles. */
export const SLAB = 16;

export interface Origin {
  readonly ox: number;
  readonly oy: number;
}

/** Isometric projection: tile (i, j) at height z to screen pixels. */
export const project = (o: Origin, i: number, j: number, z = 0): Pt => [o.ox + ((i - j) * TILE_W) / 2, o.oy + ((i + j) * TILE_H) / 2 - z];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Soft outline on a face; tops carry none. */
const FACE = (T: Theme) => ({ stroke: T.line, width: 0.9, strokeOpacity: 0.9, round: true }) as const;

export class Ground {
  readonly o: Origin;
  readonly T: Theme;
  constructor(o: Origin, T: Theme) {
    this.o = o;
    this.T = T;
  }

  P(i: number, j: number, z = 0): Pt {
    return project(this.o, i, j, z);
  }

  poly(ps: readonly Pt[], fill: Token, face = true): Shape {
    return face ? { d: polyD(ps), fill, ...FACE(this.T) } : { d: polyD(ps), fill };
  }

  seg(a: Pt, b: Pt): Shape {
    return { d: lineD(a, b), stroke: this.T.line, width: 1, strokeOpacity: 0.9, round: true };
  }

  /**
   * A box from (i0, j0) to (i1, j1), its top at zt, its left wall down to zl[0] and right wall down
   * to zl[1]. `edges` picks the top edges that get an outline: L (the j1 edge), R (i1), B (j0), F (i0).
   */
  prism(i0: number, i1: number, j0: number, j1: number, zl: number | readonly [number, number], zt: number, top: Token | null, opt: {
    left?: Token; right?: Token; cap?: readonly [Token, Token]; showL?: boolean; showR?: boolean; rim?: boolean; edges?: string;
  } = {}): Shape[] {
    const P = (i: number, j: number, z = 0) => this.P(i, j, z);
    const left = opt.left ?? this.T.side[0];
    const right = opt.right ?? this.T.side[1];
    const showL = opt.showL ?? true;
    const showR = opt.showR ?? true;
    const [zL, zR] = typeof zl === 'number' ? [zl, zl] : zl;
    const out: Shape[] = [];
    if (showL && zt > zL) {
      out.push(this.poly([P(i0, j1, zt), P(i1, j1, zt), P(i1, j1, zL), P(i0, j1, zL)], left));
      if (opt.cap && zt - zL > 4) out.push(this.poly([P(i0, j1, zt), P(i1, j1, zt), P(i1, j1, zt - 3.5), P(i0, j1, zt - 3.5)], opt.cap[0], false));
    }
    if (showR && zt > zR) {
      out.push(this.poly([P(i1, j0, zt), P(i1, j1, zt), P(i1, j1, zR), P(i1, j0, zR)], right));
      if (opt.cap && zt - zR > 4) out.push(this.poly([P(i1, j0, zt), P(i1, j1, zt), P(i1, j1, zt - 3.5), P(i1, j0, zt - 3.5)], opt.cap[1], false));
    }
    if (top) out.push(this.poly([P(i0, j0, zt), P(i1, j0, zt), P(i1, j1, zt), P(i0, j1, zt)], top, false));
    if (opt.rim ?? true) {
      const a = P(i0, j1, zt), b = P(i1, j1, zt), c = P(i1, j0, zt);
      const lit = (p: Pt, q: Pt, op: number): Shape => ({ d: lineD([p[0], p[1] + 0.9], [q[0], q[1] + 0.9]), stroke: 'isle-light', width: 1.2, strokeOpacity: op });
      if (showL) out.push(lit(a, b, 0.32));
      if (showR) out.push(lit(b, c, 0.16));
    }
    const E = opt.edges ?? (showL ? 'L' : '') + (showR ? 'R' : '');
    if (E.includes('L')) out.push(this.seg(P(i0, j1, zt), P(i1, j1, zt)));
    if (E.includes('R')) out.push(this.seg(P(i1, j0, zt), P(i1, j1, zt)));
    if (E.includes('B')) out.push(this.seg(P(i0, j0, zt), P(i1, j0, zt)));
    if (E.includes('F')) out.push(this.seg(P(i0, j0, zt), P(i0, j1, zt)));
    return out;
  }

  /** A door, window or arch in the wall under tile (i, j)'s side, the wall running z0 to z1. */
  feature(i: number, j: number, side: Side, z0: number, z1: number, kind: FaceKind): Shape[] {
    const F = (u: number, v: number): Pt => {
      const z = lerp(z0, z1, v);
      return side === 'L' ? this.P(i + u, j + 1, z) : this.P(i + 1, j + u, z);
    };
    const h = z1 - z0;
    const [w0, w1] = kind === 'door' ? [0.34, 0.66] : kind === 'arch' ? [0.3, 0.7] : [0.38, 0.62];
    const [vb, vt] = kind !== 'window' ? [0, Math.min(0.72, 22 / Math.max(h, 1))] : [0.45, 0.75];
    const bl = F(w0, vb), br = F(w1, vb), tl = F(w0, vt), tr = F(w1, vt);
    const mx = (tl[0] + tr[0]) / 2, my = (tl[1] + tr[1]) / 2;
    const r = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / 2;
    const d = `M${n(bl[0])} ${n(bl[1])} L${n(tl[0])} ${n(tl[1])} Q${n(tl[0])} ${n(tl[1] - r * 1.25)} ${n(mx)} ${n(my - r * 1.25)} ` +
      `Q${n(tr[0])} ${n(tr[1] - r * 1.25)} ${n(tr[0])} ${n(tr[1])} L${n(br[0])} ${n(br[1])} Z`;
    if (kind === 'door') {
      const g = (a: number, b: number): Pt => (side === 'L' ? this.P(i + a, j + b, z0) : this.P(i + b, j + a, z0));
      return [
        { glow: 'warm', cx: mx, cy: (bl[1] + tl[1]) / 2, rx: 16, ry: 14, opacity: 0.9 },
        { d, fill: 'isle-glow-edge', ...FACE(this.T) },
        { d: lineD([(bl[0] + br[0]) / 2, (bl[1] + br[1]) / 2], [mx, my - r * 0.9]), stroke: 'isle-door-line', width: 0.8 },
        // The step lies on the ground in front of the door, in that ground's plane.
        this.poly([g(0.38, 1), g(0.62, 1), g(0.62, 1.16), g(0.38, 1.16)], this.T.path),
      ];
    }
    return [{ d, fill: side === 'L' ? this.T.arch : this.T.plinth[2]![1], ...FACE(this.T) }];
  }

  stairs(s: Stair, steps = 4): Shape[] {
    const out: Shape[] = [];
    for (let k = 0; k < steps; k++) {
      const a = k / steps, b = (k + 1) / steps;
      const zt = s.z1 - ((s.z1 - s.z0) * k) / steps;
      out.push(...(s.axis === 'i'
        ? this.prism(s.i + a, s.i + b, s.j, s.j + 1, s.z0 - SLAB, zt, this.T.path)
        : this.prism(s.i, s.i + 1, s.j + a, s.j + b, s.z0 - SLAB, zt, this.T.path)));
    }
    return out;
  }

  /** The point a piece on tile t stands on: the top of a bed's soil, a pool's water, else the tile's top. */
  topOf(t: Tile, u = 0.5, v = 0.5): Pt {
    const z = t.e + (t.kind === 'planter' ? BED_H : t.kind === 'pool' ? -4 : 0);
    return this.P(t.i + u, t.j + v, z);
  }

  /** One tile and the walls under its open sides, with any features in them. */
  tile(t: Tile, at: (i: number, j: number) => Tile | undefined, face: (side: Side) => FaceKind | undefined): Shape[] {
    const { i, j, e, kind } = t;
    const T = this.T;
    const P = (a: number, b: number, z: number) => this.P(a, b, z);
    const nl = at(i, j + 1), nr = at(i + 1, j), nb = at(i, j - 1), nf = at(i - 1, j);
    // Where this tile's wall stops on each open side: at the neighbour's top, or, beside an
    // overhang (air under it), all the way down; an overhang's own wall stops at its underside.
    // (An overhang beside it covers what it covers, being drawn after: it never shortens the wall.)
    const low = (x: Tile | undefined) => {
      const ground = x && x.under === undefined ? x.e : -SLAB;
      return t.under !== undefined ? Math.max(t.under, ground) : ground;
    };
    const ll = low(nl);
    const lr = low(nr);
    const edges = (ll < e ? 'L' : '') + (lr < e ? 'R' : '') + (!nb || nb.e < e ? 'B' : '') + (!nf || nf.e < e ? 'F' : '');
    const grass = T.grass[(i + j) % 2]!;
    const walls: readonly [number, number] = [Math.min(ll, e), Math.min(lr, e)];
    const s: Shape[] = [];
    if (t.under !== undefined) s.push(...this.shade(i, j, t.under, nb, nf));
    if (kind === 'pool' || kind === 'planter') {
      // A basin or bed merges with same-kind neighbours: rims only on its outer sides.
      const same = (x: Tile | undefined) => x !== undefined && x.kind === kind && x.e === e;
      const m = 0.12;
      const a0 = same(nf) ? 0 : m;
      let a1 = same(nr) ? 1 : 1 - m;
      const b0 = same(nb) ? 0 : m;
      let b1 = same(nl) ? 1 : 1 - m;
      if (t.spill === 'L') b1 = 1;
      if (t.spill === 'R') a1 = 1;
      if (kind === 'pool') {
        s.push(...this.prism(i, i + 1, j, j + 1, walls, e, null, { showL: ll < e, showR: lr < e, edges }));
        const wz = e - 4;
        const strip = (u0: number, u1: number, v0: number, v1: number) =>
          this.poly([P(i + u0, j + v0, e), P(i + u1, j + v0, e), P(i + u1, j + v1, e), P(i + u0, j + v1, e)], T.path, false);
        if (b0 > 0) s.push(strip(0, 1, 0, b0));
        if (a0 > 0) s.push(strip(0, a0, 0, 1));
        s.push(this.poly([P(i + a0, j + b0, wz), P(i + a1, j + b0, wz), P(i + a1, j + b1, wz), P(i + a0, j + b1, wz)], T.water, false));
        if (b0 > 0) s.push(this.poly([P(i + a0, j + b0, e), P(i + a1, j + b0, e), P(i + a1, j + b0, wz), P(i + a0, j + b0, wz)], T.plinth[1]![1], false));
        if (a0 > 0) s.push(this.poly([P(i + a0, j + b0, e), P(i + a0, j + b1, e), P(i + a0, j + b1, wz), P(i + a0, j + b0, wz)], T.plinth[2]![1], false));
        if (a1 < 1) s.push(strip(a1, 1, 0, 1));
        if (b1 < 1) s.push(strip(0, 1, b1, 1));
        if (edges) s.push(...this.prism(i, i + 1, j, j + 1, e, e, null, { showL: false, showR: false, rim: false, edges }));
        if ((i + j) % 2 === 0) {
          s.push({ d: lineD(P(i + 0.35, j + 0.5, wz), P(i + 0.65, j + 0.5, wz)), stroke: 'isle-light', width: 1.3, round: true, opacity: 0.5 });
        }
      } else {
        const h = BED_H;
        s.push(...this.prism(i, i + 1, j, j + 1, walls, e, grass, { cap: T.cap, showL: ll < e, showR: lr < e, edges }));
        // The bed: one low stone kerb around the whole bed, soil heaped inside.
        const kl = !same(nl), kr = !same(nr);
        const ke = (kl ? 'L' : '') + (kr ? 'R' : '') + (!same(nb) ? 'B' : '') + (!same(nf) ? 'F' : '');
        s.push(...this.prism(i + (a0 ? 0.04 : 0), i + (a1 < 1 ? 0.96 : 1), j + (b0 ? 0.04 : 0), j + (b1 < 1 ? 0.96 : 1), e, e + h,
          T.kerb[0], { left: T.kerb[0], right: T.kerb[1], showL: kl, showR: kr, rim: false, edges: ke }));
        const o0 = a0 ? a0 : -0.02, o1 = a1 < 1 ? a1 : 1.02, p0 = b0 ? b0 : -0.02, p1 = b1 < 1 ? b1 : 1.02;
        s.push(this.poly([P(i + o0, j + p0, e + h), P(i + o1, j + p0, e + h), P(i + o1, j + p1, e + h), P(i + o0, j + p1, e + h)], T.soil, false));
      }
    } else {
      s.push(...this.prism(i, i + 1, j, j + 1, walls, e, kind === 'path' ? T.path : grass,
        { ...(kind === 'path' ? {} : { cap: T.cap }), showL: ll < e, showR: lr < e, edges }));
    }
    for (const [side, low] of [['L', ll], ['R', lr]] as const) {
      const f = face(side);
      if (f && low < e) s.push(...this.feature(i, j, side, low, e, f));
    }
    return s;
  }

  /**
   * An overhang's shadow on the walls it juts from (behind it, at i or j − 1), just under its slab:
   * drawn with the overhang, after those walls.
   */
  shade(i: number, j: number, under: number, nb: Tile | undefined, nf: Tile | undefined): Shape[] {
    const out: Shape[] = [];
    // The band stays on the wall: below the wall's top and above its foot.
    const span = (n: Tile | undefined): [number, number] | null => {
      if (!n) return null;
      const top = Math.min(under, n.e), foot = Math.max(under - SHADE, n.under ?? -SLAB);
      return top > foot ? [top, foot] : null;
    };
    const b = span(nb), f = span(nf);
    if (b) out.push(this.band([this.P(i, j, b[0]), this.P(i + 1, j, b[0]), this.P(i + 1, j, b[1]), this.P(i, j, b[1])]));
    if (f) out.push(this.band([this.P(i, j, f[0]), this.P(i, j + 1, f[0]), this.P(i, j + 1, f[1]), this.P(i, j, f[1])]));
    return out;
  }

  private band(ps: readonly Pt[]): Shape {
    return { d: polyD(ps), fill: this.T.line, opacity: 0.22 };
  }

  /** The stepped rock under the island: four layers, each one tile in from the last, darker as it goes down. */
  plinth(keys: Iterable<readonly [number, number]>, layers = 4, h = 18): Shape[] {
    let foot = new Set([...keys].map(([i, j]) => `${i},${j}`));
    const has = (i: number, j: number) => foot.has(`${i},${j}`);
    const out: Shape[] = [];
    let z = -SLAB;
    for (let L = 0; L < layers; L++) {
      if (L) {
        const keep = [...foot].filter((k) => {
          const [i, j] = k.split(',').map(Number) as [number, number];
          return has(i + 1, j) && has(i - 1, j) && has(i, j + 1) && has(i, j - 1);
        });
        foot = new Set(keep);
      }
      if (!foot.size) break;
      const [lc, rc] = this.T.plinth[Math.min(L, 3)]!;
      const zl = z - h;
      const cells = [...foot].map((k) => k.split(',').map(Number) as [number, number]).sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
      for (const [i, j] of cells) {
        const sl = !has(i, j + 1), sr = !has(i + 1, j);
        if (sl) out.push(this.poly([this.P(i, j + 1, z), this.P(i + 1, j + 1, z), this.P(i + 1, j + 1, zl), this.P(i, j + 1, zl)], lc));
        if (sr) out.push(this.poly([this.P(i + 1, j, z), this.P(i + 1, j + 1, z), this.P(i + 1, j + 1, zl), this.P(i + 1, j, zl)], rc));
        if (L === 1 && (i * 3 + j) % 4 === 0) {
          if (sl) out.push(...this.feature(i, j, 'L', zl + 2, z, 'arch'));
          if (sr) out.push(...this.feature(i, j, 'R', zl + 2, z, 'arch'));
        }
      }
      z = zl;
    }
    return out;
  }

  /** Water leaving a pool over its outer (j + 1) lip and falling down the cliff, fading out below. */
  waterfall(i0: number, i1: number, j: number, e: number, drop: number): Shape[] {
    const wz = e - 4;
    const a = this.P(i0, j + 1, wz), b = this.P(i1, j + 1, wz);
    const out: Shape[] = [
      { d: polyD([a, b, [b[0], b[1] + drop], [a[0], a[1] + drop]]), fill: this.T.water, fade: { y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) + drop } },
      { d: lineD(a, b), stroke: 'isle-light', width: 1.6, strokeOpacity: 0.8, round: true },
    ];
    [0.25, 0.55, 0.8].forEach((f, k) => {
      const x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f);
      out.push({ d: `M${n(x)} ${n(y + 3)} V${n(y + drop * 0.8)}`, stroke: 'isle-light', strokeOpacity: 0.55, width: 1.6, dash: [7, 9], motion: { kind: 'fall', x, y, delay: k * -0.4 } });
    });
    return out;
  }
}

/** A bed's kerb height above its tile. */
export const BED_H = 4;
/** How far an overhang's shadow reaches down the wall behind it. */
const SHADE = 10;
