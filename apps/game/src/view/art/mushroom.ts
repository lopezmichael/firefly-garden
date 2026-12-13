import { createRng } from '@firefly/core';
import { inUnits, blockerCard, warnBorder } from './pieces.ts';
import type { Css } from './pieces.ts';
import { wobbleEllipse } from './textures.ts';
import { FACE_CENTER_Y, plumeBox, SIDE_STEPS, UNIT } from './geometry.ts';
import type { Side } from './geometry.ts';

/**
 * The board mushroom (Mushroom Glade, twist): a cluster seen from the tiles' own angle, high and a
 * little in front (docs/design/board-pieces.md). Each cap is foreshortened on a short stem, a
 * crescent of gills under its front rim and its shadow straight down at its foot. The great rust
 * cap carries the number; the dots sit on the moss below. Too many: every cap shrivels where it
 * stands, grey and creased on a sagging stem, and the moss wilts. Picked by Michael on 2026-12-12
 * from the mock rounds in `art/glade/board-mushroom/`. Colours are tokens only.
 */

type Kind = 'broad' | 'cone' | 'smooth' | 'wrinkled';
interface Cap {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly fill: string;
  readonly lo: string;
  readonly kind: Kind;
  /** The great cap's pale spots. */
  readonly spotted?: boolean;
  /** A shrivelled small cap keeps a ghost of its old colour. */
  readonly tint?: string;
}

/** The cluster, in units: the great cap and the small caps round it (where each stands). */
function cluster(c: Css): { hero: Cap; small: Cap[] } {
  return {
    hero: { x: 42, y: 33, r: 23, fill: c.mushroomCap, lo: c.mushroomCapLo, kind: 'broad', spotted: true },
    small: [
      { x: 14, y: 16, r: 9, fill: c.mushroomCone, lo: c.mushroomConeLo, kind: 'cone' },
      { x: 26, y: 7, r: 4.5, fill: c.mushroomCone, lo: c.mushroomConeLo, kind: 'cone' },
      { x: 69, y: 13, r: 6.5, fill: c.mushroomPink, lo: c.mushroomPink, kind: 'smooth' },
      { x: 70, y: 50, r: 11, fill: c.mushroomBolete, lo: c.mushroomBoleteLo, kind: 'smooth' },
      { x: 12, y: 46, r: 4.5, fill: c.mushroomPink, lo: c.mushroomPink, kind: 'smooth' },
      { x: 13, y: 66, r: 4, fill: c.mushroomSage, lo: c.mushroomSage, kind: 'smooth' },
      { x: 76, y: 70, r: 3.5, fill: c.mushroomPink, lo: c.mushroomPink, kind: 'smooth' },
    ],
  };
}

/** The great cap's spots, as fractions of its radius: round the rim, clear of the number. */
const SPOTS: readonly (readonly [number, number, number])[] = [
  [-0.62, -0.42, 0.1], [0.6, -0.5, 0.09], [-0.72, 0.28, 0.08], [0.74, 0.22, 0.08], [-0.15, -0.8, 0.08], [0.25, 0.8, 0.07],
  [-0.42, 0.72, 0.07], [0.2, -0.82, 0.06], [-0.84, -0.08, 0.06], [0.86, -0.12, 0.05], [0.52, 0.62, 0.07], [-0.36, -0.66, 0.05],
  [0.42, -0.72, 0.05], [-0.62, 0.55, 0.05], [0.68, 0.42, 0.05], [-0.05, 0.86, 0.05],
];

/** A puckered rim: the outline of a shrivelled cap. */
function puckered(x: number, y: number, r: number, seed: number): Path2D {
  const p = new Path2D();
  const n = 54;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * 2 * Math.PI;
    const rr = r * (1 - 0.17 * (0.5 + 0.5 * Math.sin(a * 9 + seed)) - 0.05 * Math.sin(a * 3 + seed * 2));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (k === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

/** One cap's top, seen from straight above at (x, y); the caller foreshortens it. */
function capTop(ctx: CanvasRenderingContext2D, c: Css, m: Cap, seed: number, hero: boolean): void {
  const { x, y, r } = m;
  const shape = m.kind === 'wrinkled' ? puckered(x, y, r, seed) : new Path2D();
  if (m.kind !== 'wrinkled') shape.ellipse(x, y, r, r, 0, 0, 2 * Math.PI);
  ctx.fillStyle = m.lo;
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  // Lit from the top left: the cap colour over most of it, the shaded rim down and right.
  wobbleEllipse(ctx, x - r * 0.12, y - r * 0.14, r * 0.9, r * 0.88, r * 0.04, seed);
  ctx.fillStyle = m.fill;
  ctx.fill();
  ctx.lineCap = 'round';
  if (m.kind === 'broad') {
    // Faint growth rings, as on a wide flat cap.
    ctx.strokeStyle = m.lo;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.1;
    for (const k of [0.45, 0.72]) {
      ctx.beginPath();
      ctx.arc(x, y, r * k, 0.4, 2.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (m.kind === 'cone') {
    // From above, a cone is streaks running out from its tip.
    ctx.strokeStyle = m.lo;
    ctx.lineWidth = 0.9;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + 0.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
      ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r * 0.26, 0, 2 * Math.PI);
    ctx.fillStyle = m.lo;
    ctx.fill();
  } else if (m.kind === 'wrinkled') {
    // Shrivelled: a ghost of its old colour, a curled-in rim, creases running in from it.
    if (m.tint) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = m.tint;
      ctx.fill(shape);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = m.lo;
    ctx.lineWidth = hero ? 2.2 : 1.4;
    ctx.stroke(puckered(x, y, r * 0.8, seed + 1));
    ctx.lineWidth = hero ? 1.3 : 0.9;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI + seed;
      const r0 = r * (k % 2 ? 0.55 : 0.4);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.25) * r * 0.75, y + Math.sin(a + 0.25) * r * 0.75, x + Math.cos(a + 0.1) * r0, y + Math.sin(a + 0.1) * r0);
      ctx.stroke();
    }
  }
  if (m.spotted) {
    ctx.fillStyle = c.mushroomStem;
    for (const [sx, sy, sr] of SPOTS) {
      wobbleEllipse(ctx, x + sx * r, y + sy * r, sr * r, sr * r * 0.85, 0.3, seed + sx * 7);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = c.sumi;
  ctx.lineWidth = hero ? 1.8 : 1.2;
  ctx.stroke(shape);
  ctx.beginPath();
  ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.72, Math.PI * 1.05, Math.PI * 1.45);
  ctx.strokeStyle = c.paper;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = hero ? 2 : 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * One mushroom standing at (m.x, m.y), at the tiles' angle: its shadow at its foot, a sliver of
 * stem, a crescent of gills under the front rim, and its top foreshortened to 0.8.
 */
function mushroom(ctx: CanvasRenderingContext2D, c: Css, m: Cap, seed: number, hero: boolean): void {
  const sag = m.kind === 'wrinkled' ? 0.55 : 1;
  const lift = (hero ? 9 : Math.max(3, m.r * 0.6)) * sag;
  const base = m.y + lift * 0.45, capY = m.y - lift * 0.55, sq = 0.8;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = c.nightDeep;
  ctx.beginPath();
  ctx.ellipse(m.x, base, m.r * 0.85, m.r * 0.28, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  const w = m.r * 0.38;
  ctx.beginPath();
  ctx.roundRect(m.x - w / 2, capY, w, base - capY, w * 0.4);
  ctx.fillStyle = c.mushroomStem;
  ctx.fill();
  ctx.strokeStyle = c.sumi;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(m.x, capY + m.r * sq * 0.16, m.r * 0.96, m.r * sq, 0, 0, 2 * Math.PI);
  ctx.fillStyle = m.kind === 'wrinkled' ? c.mushroomDryLo : c.mushroomGill;
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(m.x, capY);
  ctx.scale(1, sq);
  ctx.translate(-m.x, -capY);
  capTop(ctx, c, { ...m, y: capY }, seed, hero);
  ctx.restore();
}

function moss(ctx: CanvasRenderingContext2D, c: Css, wilted: boolean): void {
  ctx.fillStyle = wilted ? c.wiltLo : c.mossPlainLo;
  for (const [x, y, rx, ry, seed] of [[40, 40, 30, 26, 31], [16, 24, 12, 12, 32], [68, 56, 15, 14, 33], [42, 66, 28, 9, 34], [14, 62, 9, 9, 35]] as const) {
    wobbleEllipse(ctx, x, y, rx, ry, 1.6, seed);
    ctx.fill();
  }
  ctx.strokeStyle = wilted ? c.wilt : c.mossLo;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y] of [[30, 62], [52, 61], [60, 70], [24, 54]] as const) {
    ctx.moveTo(x - 3, y + 1);
    ctx.quadraticCurveTo(x, y - 3, x + 3, y + 1);
  }
  ctx.stroke();
}

/** Too many: the cap shrinks, greys and creases where it stands. */
function shrivel(c: Css, m: Cap, hero: boolean): Cap {
  // The great cap goes darkest, so the warn number on it keeps its contrast (tests/contrast.test.ts).
  return hero
    ? { x: m.x, y: m.y, r: m.r * 0.86, fill: c.mushroomDryLo, lo: c.mushroomDryDeep, kind: 'wrinkled' }
    : { x: m.x, y: m.y, r: m.r * 0.75, fill: c.mushroomDry, lo: c.mushroomDryLo, kind: 'wrinkled', tint: m.fill };
}

/**
 * The mushroom on its dark card. `wilted` is too many: shrivelled caps, wilted moss and the
 * dashed warn border the wilted bush has. The number and dots are drawn by the board on top.
 */
export function drawMushroom(ctx: CanvasRenderingContext2D, c: Css, cell: number, wilted: boolean): void {
  inUnits(ctx, cell, () => {
    blockerCard(ctx, c);
    if (wilted) warnBorder(ctx, c);
    moss(ctx, c, wilted);
    const { hero, small } = cluster(c);
    const draw = (m: Cap, seed: number, isHero: boolean) => mushroom(ctx, c, wilted ? shrivel(c, m, isHero) : m, seed, isHero);
    // Back to front: the caps behind the great one, the great cap, then the ones in front of it.
    const order = small.map((m, k) => [m, k] as const).sort((a, b) => a[0].y - b[0].y);
    for (const [m, k] of order) if (m.y <= hero.y) draw(m, 11 + k, false);
    draw(hero, 5, true);
    for (const [m, k] of order) if (m.y > hero.y) draw(m, 11 + k, false);
  });
}

/**
 * A happy mushroom's puff of spores, in a 20-unit box drawn `px` CSS pixels wide: a faint mist,
 * loose specks without outlines (a few catching the light) and two gold flecks. One drawing per
 * variant, seeded, so a garden always looks the same.
 */
export function drawSporePuff(ctx: CanvasRenderingContext2D, c: Css, px: number, variant: number): void {
  ctx.save();
  ctx.scale(px / 20, px / 20);
  const rand = createRng(97 + variant * 31).next;
  const mist = ctx.createRadialGradient(10, 10, 0, 10, 10, 9.5);
  mist.addColorStop(0, `${c.sporeWash}66`);
  mist.addColorStop(1, `${c.sporeWash}00`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 20, 20);
  for (let k = 0; k < 14; k++) {
    const a = rand() * 2 * Math.PI, d = Math.sqrt(rand()) * 7.5;
    const x = 10 + Math.cos(a) * d, y = 10 + Math.sin(a) * d;
    const r = 0.35 + rand() * 0.7, bright = rand() < 0.2;
    // A halo stops at the box's edge, so the baked puff is never cut off straight.
    const halo = Math.min(r * (bright ? 4 : 2.4), 10 - d);
    const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
    g.addColorStop(0, `${c.spore}${bright ? 'dd' : '99'}`);
    g.addColorStop(1, `${c.spore}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, halo, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = c.spore;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = c.gold;
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.arc(5 + rand() * 10, 5 + rand() * 10, 0.7 + rand() * 0.4, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

/** One spore speck with its halo, and a hair of deeper lilac so it still reads on a lit tile. */
function speck(ctx: CanvasRenderingContext2D, c: Css, x: number, y: number, r: number, alpha: number, bright: boolean): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const halo = r * (bright ? 4.5 : 2.6);
  const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
  g.addColorStop(0, `${c.spore}${bright ? 'dd' : '99'}`);
  g.addColorStop(1, `${c.spore}00`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, halo, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = c.spore;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = c.mushroomConeLo;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Half of a mushroom's counting plume (Michael's pick, 2026-12-12): spores drift off the mushroom's
 * own cap toward one side tile like a breath of smoke, a faint mist that widens and fades along a
 * gently curving path with loose specks through it. `cap` draws the half on the mushroom's tile,
 * `side` the half on the side tile; each is clipped to `plumeBox`, in the tile's own frame (`cell` CSS
 * pixels to a tile; the caller bakes just the box). Seeded per side, so both halves are one plume and a garden always
 * looks the same.
 */
export function drawSporePlume(ctx: CanvasRenderingContext2D, c: Css, cell: number, part: 'cap' | 'side', side: Side, gapUnits: number): void {
  const [dx, dy] = SIDE_STEPS[side]!;
  const box = plumeBox(part, side, gapUnits);
  ctx.save();
  ctx.scale(cell / UNIT, cell / UNIT);
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  // Drawn in the side tile's units: the cap half moves the side tile to where it sits from the mushroom.
  const step = UNIT + gapUnits;
  if (part === 'cap') ctx.translate(dx * step, dy * step);
  // From just off the cap's centre to well into the side tile's face.
  const mid = UNIT / 2, cy = FACE_CENTER_Y;
  const sx = mid - dx * step + dx * 22, sy = cy - dy * step + dy * 18;
  const ex = mid + dx * 22, ey = cy + dy * 20;
  const rand = createRng(17 + side * 101).next;
  const curl = (rand() < 0.5 ? -1 : 1) * (3 + rand() * 3);
  const along = (t: number, off: number): [number, number] => {
    const o = off + Math.sin(t * Math.PI * 1.2) * curl;
    return [sx + (ex - sx) * t - dy * o, sy + (ey - sy) * t + dx * o];
  };
  const spread = (t: number) => 3 + t * 26;
  // The mist: overlapping soft puffs, faint, widening, fading at the far end.
  for (let k = 0; k < 11; k++) {
    const t = 0.04 + (k / 10) * 0.96;
    const [x, y] = along(t, (rand() - 0.5) * spread(t) * 0.6);
    const r = 6 + t * 22 + rand() * 4;
    const a = Math.round((0.42 - t * 0.2) * 255).toString(16).padStart(2, '0');
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${c.sporeWash}${a}`);
    g.addColorStop(1, `${c.sporeWash}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  // The specks: denser near the cap, loosening as they drift; a few catch the light.
  for (let k = 0; k < 72; k++) {
    const t = Math.pow(rand(), 0.75);
    const off = (rand() + rand() + rand() - 1.5) * spread(t) * 1.15;
    const [x, y] = along(t, off);
    const r = (0.5 + rand() * 1.0) * (0.75 + t * 0.55);
    const fade = 1 - Math.pow(t, 3) * 0.7;
    speck(ctx, c, x, y, r, fade * (0.55 + rand() * 0.45), rand() < 0.12);
  }
  ctx.restore();
}
