/**
 * The island renderer's output: a list of shapes, each an SVG path string with its paint given as
 * theme token names (`world-rose-grass`, `isle-ink`, without the `--ff-` prefix), never colour
 * values. Pure (no DOM), so tests can read it; `toSvg` turns it into an SVG for comparison with the
 * prototype (`art/island/render.py`), and `bake.ts` paints it on a canvas with Path2D.
 */

/** A theme token's name without `--ff-`. */
export type Token = string;

/**
 * The two radial glows the kit uses, as the boards drew them: `warm` (lamps, doors, the cottage;
 * isle-glow to isle-glow-edge) and `mote` (fireflies and lanterns; isle-mote to isle-lantern-glow).
 */
export type GlowKind = 'warm' | 'mote';

/** Parts that move: the scene draws them every frame, the bake leaves them out. */
export type Motion = 'smoke' | 'fall' | 'sway' | 'hop';

export interface Motive {
  readonly kind: Motion;
  /** Its pivot or origin in island pixels. */
  readonly x: number;
  readonly y: number;
  /** Seconds of offset into its cycle, so neighbours don't move in step. */
  readonly delay: number;
  /** For a group (one lantern, the frog), which group it belongs to. */
  readonly group?: number;
}

export interface PathShape {
  readonly d: string;
  readonly fill?: Token;
  /** A vertical fade of `fill` from y0 (opaque) to y1 (clear), the waterfall's. */
  readonly fade?: { readonly y0: number; readonly y1: number };
  readonly stroke?: Token;
  readonly width?: number;
  /** The whole shape's opacity. */
  readonly opacity?: number;
  readonly strokeOpacity?: number;
  readonly round?: boolean;
  readonly dash?: readonly [number, number];
  readonly motion?: Motive;
}

export interface GlowShape {
  readonly glow: GlowKind;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly opacity?: number;
  readonly motion?: Motive;
}

export type Shape = PathShape | GlowShape;

export const isGlow = (s: Shape): s is GlowShape => 'glow' in s;

/** One decimal, as the prototype writes its numbers. */
export const n = (v: number): string => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);

export type Pt = readonly [number, number];

/** An open line through the points. */
export const polylineD = (ps: readonly Pt[]): string => `M${ps.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')}`;
export const polyD = (ps: readonly Pt[]): string => `${polylineD(ps)} Z`;
export const circleD = (cx: number, cy: number, r: number): string => ellipseD(cx, cy, r, r);

/**
 * A crescent: the disc of radius r at (cx, cy) less the disc of radius br at (cx + bx, cy + by),
 * so the sky shows through the bite whatever colour it is. The bite must cut the disc's edge.
 */
export function crescentD(cx: number, cy: number, r: number, bx: number, by: number, br: number): string {
  const d = Math.hypot(bx, by);
  const a = (r * r - br * br + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
  const ux = bx / d, uy = by / d;
  const p1x = cx + a * ux - h * uy, p1y = cy + a * uy + h * ux;
  const p2x = cx + a * ux + h * uy, p2y = cy + a * uy - h * ux;
  // The disc's long way round, away from the bite, then back along the bite's edge.
  return `M${n(p1x)} ${n(p1y)}A${n(r)} ${n(r)} 0 1 1 ${n(p2x)} ${n(p2y)}A${n(br)} ${n(br)} 0 0 0 ${n(p1x)} ${n(p1y)}Z`;
}
export const ellipseD = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${n(cx - rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)} Z`;
export const rectD = (x: number, y: number, w: number, h: number): string =>
  `M${n(x)} ${n(y)} H${n(x + w)} V${n(y + h)} H${n(x)} Z`;
export const lineD = (a: Pt, b: Pt): string => `M${n(a[0])} ${n(a[1])} L${n(b[0])} ${n(b[1])}`;

/** The gradient stops of each glow, as token names: [offset, token, opacity]. */
export const GLOW_STOPS: Readonly<Record<GlowKind, readonly (readonly [number, Token, number])[]>> = {
  warm: [[0, 'isle-glow', 0.95], [0.4, 'isle-glow-edge', 0.45], [1, 'isle-glow-edge', 0]],
  mote: [[0, 'isle-mote', 1], [0.35, 'isle-lantern-2', 0.7], [1, 'isle-lantern-glow', 0]],
};

/** The fade's stops: [offset, opacity]. */
export const FADE_STOPS: readonly (readonly [number, number])[] = [[0, 1], [0.6, 0.85], [1, 0]];

const attr = (name: string, v: string | number | undefined): string => (v === undefined ? '' : ` ${name}="${v}"`);

/**
 * The shapes as an SVG document, colours resolved through `color` (token → CSS colour). For tests
 * and the comparison with the prototype; the game paints with `bake.ts`.
 */
export function toSvg(shapes: readonly Shape[], color: (t: Token) => string, w: number, h: number, background?: readonly Token[]): string {
  const defs: string[] = [];
  const body: string[] = [];
  if (background) {
    defs.push(`<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">${background.map((t, k) => `<stop offset="${k === 1 ? 0.55 : k / 2}" stop-color="${color(t)}"/>`).join('')}</linearGradient>`);
    body.push(`<rect width="${w}" height="${h}" fill="url(#bg)"/>`);
  }
  for (const g of ['warm', 'mote'] as const) {
    defs.push(`<radialGradient id="glow-${g}">${GLOW_STOPS[g].map(([o, t, a]) => `<stop offset="${o}" stop-color="${color(t)}" stop-opacity="${a}"/>`).join('')}</radialGradient>`);
  }
  shapes.forEach((s, k) => {
    // Moving parts are drawn at rest; smoke at rest is not there yet.
    if (s.motion?.kind === 'smoke') return;
    if (isGlow(s)) {
      body.push(`<ellipse cx="${n(s.cx)}" cy="${n(s.cy)}" rx="${n(s.rx)}" ry="${n(s.ry)}" fill="url(#glow-${s.glow})"${attr('opacity', s.opacity)}/>`);
      return;
    }
    let fill = s.fill === undefined ? 'none' : color(s.fill);
    if (s.fade && s.fill !== undefined) {
      const id = `fade${k}`;
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(s.fade.y0)}" x2="0" y2="${n(s.fade.y1)}">${FADE_STOPS.map(([o, a]) => `<stop offset="${o}" stop-color="${fill}" stop-opacity="${a}"/>`).join('')}</linearGradient>`);
      fill = `url(#${id})`;
    }
    body.push(`<path d="${s.d}" fill="${fill}"` +
      (s.stroke === undefined ? '' : ` stroke="${color(s.stroke)}" stroke-width="${s.width ?? 1}"${attr('stroke-opacity', s.strokeOpacity)}`) +
      (s.round ? ' stroke-linecap="round" stroke-linejoin="round"' : '') +
      (s.dash ? ` stroke-dasharray="${s.dash.join(' ')}"` : '') +
      `${attr('opacity', s.opacity)}/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>${body.join('')}</svg>`;
}
