/**
 * The board mushroom seen from above (Michael, 2026-12-12: the front view sits oddly beside the
 * spore and thread glows, which lie flat on the board). Caps are circles lit from the top left,
 * each casting a soft shadow down and right; too many tips them over, showing their gills.
 */
import type { Palette } from '../../../apps/game/src/view/theme.ts';
import { wobbleEllipse } from '../../../apps/game/src/view/art/textures.ts';
import type { Fungus, State } from './mushroom.ts';

type Css = Palette['css'];
export type Overhead = 'above' | 'compass';
type Kind = 'broad' | 'cone' | 'spots' | 'smooth' | 'wrinkled';
type TopCap = { x: number; y: number; r: number; fill: string; lo: string; kind: Kind; spotted?: boolean; tint?: string };

function caps(f: Fungus, take: Overhead): { hero: TopCap; small: TopCap[] } {
  if (take === 'compass') {
    return {
      hero: { x: 42, y: 38, r: 25, fill: f.rust, lo: f.rustLo, kind: 'spots' },
      small: [
        { x: 42, y: 8, r: 6.5, fill: f.lilac, lo: f.lilacLo, kind: 'cone' },
        { x: 76, y: 38, r: 6.5, fill: f.pink, lo: f.pink, kind: 'smooth' },
        { x: 42, y: 70, r: 6.5, fill: f.orange, lo: f.orangeLo, kind: 'smooth' },
        { x: 8, y: 38, r: 6.5, fill: f.sage, lo: f.sage, kind: 'smooth' },
      ],
    };
  }
  return {
    hero: { x: 42, y: 33, r: 23, fill: f.rust, lo: f.rustLo, kind: 'broad', spotted: true },
    small: [
      { x: 14, y: 16, r: 9, fill: f.lilac, lo: f.lilacLo, kind: 'cone' },
      { x: 26, y: 7, r: 4.5, fill: f.lilac, lo: f.lilacLo, kind: 'cone' },
      { x: 69, y: 13, r: 6.5, fill: f.pink, lo: f.pink, kind: 'smooth' },
      { x: 70, y: 50, r: 11, fill: f.orange, lo: f.orangeLo, kind: 'smooth' },
      { x: 12, y: 46, r: 4.5, fill: f.pink, lo: f.pink, kind: 'smooth' },
      { x: 13, y: 66, r: 4, fill: f.sage, lo: f.sage, kind: 'smooth' },
      { x: 76, y: 70, r: 3.5, fill: f.pink, lo: f.pink, kind: 'smooth' },
    ],
  };
}

/** Where the number and the dots sit, in units. */
export const OVERHEAD_LAYOUT: Record<Overhead, { numberY: number; dotsY: number }> = {
  above: { numberY: 33, dotsY: 66 },
  compass: { numberY: 33, dotsY: 51 },
};

function shadow(ctx: CanvasRenderingContext2D, c: Css, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = c.nightDeep;
  ctx.beginPath(); ctx.ellipse(x + rx * 0.16, y + ry * 0.24, rx * 1.02, ry * 1.02, 0, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
}

function upright(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, m: TopCap, seed: number, hero: boolean, cast = true): void {
  const { x, y, r } = m;
  if (cast) shadow(ctx, c, x, y, r, r);
  const shape = m.kind === 'wrinkled' ? puckered(x, y, r, seed) : new Path2D();
  if (m.kind !== 'wrinkled') shape.ellipse(x, y, r, r, 0, 0, 2 * Math.PI);
  ctx.fillStyle = m.lo; ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  // Lit from the top left: the cap colour over most of it, the shaded rim down and right.
  wobbleEllipse(ctx, x - r * 0.12, y - r * 0.14, r * 0.9, r * 0.88, r * 0.04, seed);
  ctx.fillStyle = m.fill; ctx.fill();
  if (m.kind === 'broad') {
    // Growth rings, faint, like a wide flat cap.
    ctx.strokeStyle = m.lo; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.1;
    for (const k of [0.45, 0.72]) { ctx.beginPath(); ctx.arc(x, y, r * k, 0.4, 2.6); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (m.kind === 'cone') {
    // Seen from above, a cone is streaks running out from its tip.
    ctx.strokeStyle = m.lo; ctx.lineWidth = 0.9;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + 0.2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(x, y, r * 0.26, 0, 2 * Math.PI); ctx.fillStyle = m.lo; ctx.fill();
  } else if (m.kind === 'wrinkled') {
    // Shrivelled: a ghost of its old colour, a curled-in rim, creases running in from it.
    if (m.tint) { ctx.globalAlpha = 0.3; ctx.fillStyle = m.tint; ctx.fill(shape); ctx.globalAlpha = 1; }
    ctx.strokeStyle = m.lo; ctx.lineWidth = hero ? 2.2 : 1.4;
    ctx.stroke(puckered(x, y, r * 0.8, seed + 1));
    ctx.strokeStyle = m.lo; ctx.lineWidth = hero ? 1.3 : 0.9; ctx.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI + seed;
      const r0 = r * (k % 2 ? 0.55 : 0.4);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.25) * r * 0.75, y + Math.sin(a + 0.25) * r * 0.75, x + Math.cos(a + 0.1) * r0, y + Math.sin(a + 0.1) * r0);
      ctx.stroke();
    }
  }
  if (m.kind === 'spots' || m.spotted) {
    const spots: readonly (readonly [number, number, number])[] = hero
      ? [[-0.62, -0.42, 0.1], [0.6, -0.5, 0.09], [-0.72, 0.28, 0.08], [0.74, 0.22, 0.08], [-0.15, -0.8, 0.08], [0.25, 0.8, 0.07], [-0.42, 0.72, 0.07],
        [0.2, -0.82, 0.06], [-0.84, -0.08, 0.06], [0.86, -0.12, 0.05], [0.52, 0.62, 0.07], [-0.36, -0.66, 0.05], [0.42, -0.72, 0.05], [-0.62, 0.55, 0.05], [0.68, 0.42, 0.05], [-0.05, 0.86, 0.05]]
      : [[-0.5, -0.4, 0.12], [0.45, -0.3, 0.1], [0, 0.5, 0.1]];
    for (const [sx, sy, sr] of spots) {
      wobbleEllipse(ctx, x + sx * r, y + sy * r, sr * r, sr * r * 0.85, 0.3, seed + sx * 7);
      ctx.fillStyle = f.stem; ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = c.sumi; ctx.lineWidth = hero ? 1.8 : 1.2; ctx.stroke(shape);
  ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.72, Math.PI * 1.05, Math.PI * 1.45);
  ctx.strokeStyle = c.paper; ctx.globalAlpha = 0.45; ctx.lineWidth = hero ? 2 : 1.2; ctx.lineCap = 'round'; ctx.stroke(); ctx.globalAlpha = 1;
}

/** A puckered rim: the outline of a shrivelled cap. */
function puckered(x: number, y: number, r: number, seed: number): Path2D {
  const p = new Path2D();
  const n = 54;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * 2 * Math.PI;
    const rr = r * (1 - 0.17 * (0.5 + 0.5 * Math.sin(a * 9 + seed)) - 0.05 * Math.sin(a * 3 + seed * 2));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (k === 0) p.moveTo(px, py); else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

/** Too many: every cap shrivels where it stands, grey and creased, on a sagging stem. */
function shrivelled(f: Fungus, m: TopCap, hero: boolean): TopCap {
  return { ...m, r: m.r * (hero ? 0.86 : 0.75), fill: f.grey, lo: f.greyLo, kind: 'wrinkled', spotted: false, tint: m.fill };
}

function moss(ctx: CanvasRenderingContext2D, c: Css, take: Overhead, wilted: boolean): void {
  const lumps: readonly (readonly [number, number, number, number])[] = take === 'compass'
    ? [[42, 38, 31, 29]]
    : [[40, 40, 30, 26], [16, 24, 12, 12], [68, 56, 15, 14], [42, 66, 28, 9], [14, 62, 9, 9]];
  lumps.forEach(([x, y, rx, ry], k) => {
    wobbleEllipse(ctx, x, y, rx, ry, 1.6, 31 + k);
    ctx.fillStyle = wilted ? c.wiltLo : c.mossPlainLo; ctx.fill();
  });
  ctx.strokeStyle = wilted ? c.wilt : c.mossLo; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y] of take === 'compass' ? ([[20, 20], [64, 20], [20, 58], [64, 58]] as const) : [[30, 62], [52, 61], [60, 70], [24, 54]] as const) {
    ctx.moveTo(x - 3, y + 1); ctx.quadraticCurveTo(x, y - 3, x + 3, y + 1);
  }
  ctx.stroke();
}

/**
 * Round 3: the same cap at the tiles' own angle (high, a little in front). The cap is
 * foreshortened, lifted on a sliver of stem, a crescent of gills shows under its front rim, and
 * its shadow falls straight down at its foot, like the firefly's.
 */
function tiltUpright(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, m: TopCap, seed: number, hero: boolean): void {
  const sag = m.kind === 'wrinkled' ? 0.55 : 1;
  const lift = (hero ? 9 : Math.max(3, m.r * 0.6)) * sag;
  const base = m.y + lift * 0.45, capY = m.y - lift * 0.55, sq = 0.8;
  ctx.save();
  ctx.globalAlpha = 0.45; ctx.fillStyle = c.nightDeep;
  ctx.beginPath(); ctx.ellipse(m.x, base, m.r * 0.85, m.r * 0.28, 0, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
  const w = m.r * 0.38;
  ctx.beginPath(); ctx.roundRect(m.x - w / 2, capY, w, base - capY, w * 0.4);
  ctx.fillStyle = f.stem; ctx.fill();
  ctx.strokeStyle = c.sumi; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(m.x, capY + m.r * sq * 0.16, m.r * 0.96, m.r * sq, 0, 0, 2 * Math.PI);
  ctx.fillStyle = m.kind === 'wrinkled' ? f.greyLo : f.gill; ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(m.x, capY); ctx.scale(1, sq); ctx.translate(-m.x, -capY);
  upright(ctx, c, f, { ...m, y: capY }, seed, hero, false);
  ctx.restore();
}

export type View = 'top' | 'tilt';

/** Number and dots at the tilted angle (the caps sit higher on their stems). */
export const TILT_LAYOUT: Record<Overhead, { numberY: number; dotsY: number }> = {
  above: { numberY: 28, dotsY: 66 },
  compass: { numberY: 32, dotsY: 46 },
};

export function drawOverhead(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, take: Overhead, state: State, view: View = 'top'): void {
  const { hero, small } = caps(f, take);
  if (state === 'over') {
    ctx.save();
    ctx.setLineDash([6, 4]); ctx.strokeStyle = c.warn; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(4, 4, 76, 70, 5); ctx.stroke();
    ctx.restore();
  }
  moss(ctx, c, take, state === 'over');
  const tilt = view === 'tilt';
  const draw = (m: TopCap, seed: number, isHero: boolean): void => {
    const cap = state === 'over' ? shrivelled(f, m, isHero) : m;
    (tilt ? tiltUpright : upright)(ctx, c, f, cap, seed, isHero);
  };
  // Back to front, so nearer caps overlap the ones behind them at the tilted angle.
  const order = [...small].map((m, k) => [m, k] as const).sort((a, b) => a[0].y - b[0].y);
  const behind = order.filter(([m]) => !tilt || m.y <= hero.y), before = order.filter(([m]) => tilt && m.y > hero.y);
  for (const [m, k] of behind) draw(m, 11 + k, false);
  draw(hero, 5, true);
  for (const [m, k] of before) draw(m, 11 + k, false);
  if (state === 'happy') {
    for (const [x, y, r] of [[26, 22, 1.6], [56, 20, 1.4], [60, 36, 1.2], [24, 40, 1.1], [44, 14, 1.1], [14, 16, 1], [69, 13, 1]] as const) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = c.gold; ctx.fill();
    }
    for (const [x, y, r] of [[8, 8, 1.8], [33, 3, 1.3], [58, 5, 1.6], [79, 24, 1.4], [5, 30, 1.2], [80, 62, 1.3], [28, 75, 1.1], [62, 76, 1.2]] as const) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, `${f.spore}cc`); g.addColorStop(1, `${f.spore}00`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 2 * Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = f.spore; ctx.fill();
    }
  }
}
