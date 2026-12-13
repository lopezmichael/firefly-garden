import type { Palette } from '../theme.ts';
import { UNIT } from './geometry.ts';
import type { BushKind } from './geometry.ts';
import { pooledEdge, texturize, wash, wobbleEllipse, wobblePath } from './textures.ts';

/**
 * The board's pieces in the ink and wash look, drawn with 2D canvas into the
 * board's per-size texture cache. Shapes are ported from the "Components ·
 * states, icons, coin" board of the design canvas, in its 84-unit tile space
 * (`UNIT`, see geometry.ts): a face 82 × 76 with a 7-unit front edge below
 * it, so the whole piece fits its cell. Colours are tokens only
 * (`pal.css.<token>`).
 */

export type Css = Palette['css'];

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The card: face and front edge, `edgeColor` under `faceColor`, in units. */
function card(ctx: CanvasRenderingContext2D, face: string, edge: string): void {
  ctx.fillStyle = edge;
  roundRect(ctx, 1, 8, 82, 76, 6);
  ctx.fill();
  ctx.fillStyle = face;
  roundRect(ctx, 1, 1, 82, 76, 6);
  ctx.fill();
}

/**
 * Card fibre over the face only: drawn on a scratch layer clipped to the face, so
 * the front edge stays a clean band (the canvas filters only the face rect).
 */
function fibreFace(ctx: CanvasRenderingContext2D, c: Css): void {
  ctx.save();
  roundRect(ctx, 1, 1, 82, 76, 6);
  ctx.clip();
  texturize(ctx, 'fibre', c.wing, 14, 11, 1, 1, 82, 76);
  ctx.restore();
}

/** Run `draw` in unit space for a texture `cell` CSS pixels wide. */
export function inUnits(ctx: CanvasRenderingContext2D, cell: number, draw: () => void): void {
  ctx.save();
  ctx.scale(cell / UNIT, cell / UNIT);
  draw();
  ctx.restore();
}

/** The dark card a blocker sits on (bush, mushroom): dusk face and edge, with fibre. */
export function blockerCard(ctx: CanvasRenderingContext2D, c: Css): void {
  card(ctx, c.dusk, c.duskEdge);
  fibreFace(ctx, c);
}

/** The dashed warn border a blocker with too many fireflies wears, in units. */
export function warnBorder(ctx: CanvasRenderingContext2D, c: Css): void {
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = c.warn;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 4, 4, 76, 70, 5);
  ctx.stroke();
  ctx.restore();
}

/** Dark path tile: dusk card, fibre, a soft inner dusk wash. */
export function drawDarkTile(ctx: CanvasRenderingContext2D, c: Css, cell: number): void {
  inUnits(ctx, cell, () => {
    card(ctx, c.dusk, c.duskEdge);
    fibreFace(ctx, c);
    ctx.globalAlpha = 0.5;
    wash(ctx, c.duskWash, 7, 7, 70, 64, 4, 1.6, 7);
    ctx.globalAlpha = 1;
  });
}

/**
 * Lit tile: paper lit from within. A pale gold wash, a luminous warm-white centre
 * that reaches most of the face, gold pooling only toward the wobbled edge, light
 * grain, ink outline. `bright` is a tile two or more beams light: its centre is
 * wider and whiter, so crossing reads as more light, never as a fault.
 */
export function drawLitTile(ctx: CanvasRenderingContext2D, c: Css, cell: number, bright = false): void {
  inUnits(ctx, cell, () => {
    card(ctx, c.paper, c.goldEdge);
    wash(ctx, c.gold, 6, 6, 72, 66, 5, 1.6, 7);
    ctx.save();
    wobblePath(ctx, 6, 6, 72, 66, 5, 1.6, 7);
    ctx.clip();
    // The light inside: glow-soft over most of the face, warm white at the heart.
    const cy = 6 + 66 * 0.48, reach = bright ? 0.82 : 0.72;
    const g = ctx.createRadialGradient(42, cy, 0, 42, cy, 72 * reach);
    g.addColorStop(0, bright ? c.glow : `${c.glowWarm}f2`);
    g.addColorStop(bright ? 0.42 : 0.32, `${c.glowWarm}${bright ? 'e0' : 'c4'}`);
    g.addColorStop(0.7, `${c.glowSoft}7a`);
    g.addColorStop(1, `${c.glowSoft}00`);
    ctx.fillStyle = g;
    ctx.fillRect(6, 6, 72, 66);
    texturize(ctx, 'grain', c.paperGrain, 46, 31, 6, 6, 72, 66);
    ctx.restore();
    // Pigment pools at the rim: the gold is strongest where the light is weakest.
    pooledEdge(ctx, c.goldPool, 6, 6, 72, 66, 5, 3, 1.6, 7);
    ctx.strokeStyle = c.sumi;
    ctx.lineWidth = 2;
    roundRect(ctx, 1, 1, 82, 76, 6);
    ctx.stroke();
  });
}

/**
 * The solved garden's halo: warm light round the outside of a `w × h` rounded rect inset by
 * `margin` (CSS pixels), baked once (a canvas shadow, never a live filter). The rect itself is
 * cut out, so the gaps between tiles stay night and only the board's edge glows.
 */
export function drawHalo(ctx: CanvasRenderingContext2D, c: Css, rects: readonly (readonly [number, number, number, number])[], radius: number, blur: number): void {
  const res = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  ctx.save();
  ctx.shadowColor = c.glowSoft;
  ctx.shadowBlur = blur * res;
  ctx.fillStyle = c.gold;
  // The garden's outline: one rounded rectangle for a full board, or the union of a shaped
  // garden's rows (square, so the rows meet without notches), so the light follows its edge and
  // never glows over cells it doesn't have.
  ctx.beginPath();
  for (const [x, y, w, h] of rects) {
    if (rects.length === 1) ctx.roundRect(x, y, w, h, radius);
    else ctx.rect(x, y, w, h);
  }
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill();
  ctx.restore();
}

const BUSH_LINE = new Path2D('M11 60 C14 30 38 10 64 18 C76 26 78 48 73 64');
const BUSH_HIGHLIGHT = new Path2D('M24 28 q6 -6 12 -2 M50 22 q6 -2 10 4');
const PLAIN_LEAVES = new Path2D('M22 40 q5 -5 10 -2 M44 30 q5 -4 10 0 M54 48 q4 -3 8 1 M30 54 q4 -3 8 0');
const WILT_DROOP = new Path2D('M17 48 q-4 8 -2 14 M67 48 q4 8 2 14 M29 38 q-6 4 -8 10 M55 38 q6 4 8 10');

function stroke(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke(path);
}

function blob(ctx: CanvasRenderingContext2D, color: string, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  wobbleEllipse(ctx, cx, cy, rx, ry, 1.6, seed);
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * A bush on its dark card. Numbered: three-lobe moss with highlights. Plain (no
 * number, only blocks light): deeper and leafier. Wilted (too many): a slumped
 * olive mound inside a dashed warn border, two fallen petals.
 */
export function drawBush(ctx: CanvasRenderingContext2D, c: Css, cell: number, kind: BushKind): void {
  inUnits(ctx, cell, () => {
    blockerCard(ctx, c);
    if (kind === 'wilted') {
      warnBorder(ctx, c);
      blob(ctx, c.wiltLo, 27, 54, 18, 13, 3);
      blob(ctx, c.wiltLo, 57, 54, 18, 13, 5);
      blob(ctx, c.wilt, 42, 44, 21, 16, 9);
      stroke(ctx, WILT_DROOP, c.sumi, 1.8);
      for (const [x, y, a] of [[16, 72, -25], [70, 20, 30]] as const) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((a * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.5, 2, 0, 0, 2 * Math.PI);
        ctx.fillStyle = c.rose;
        ctx.fill();
        ctx.restore();
      }
      return;
    }
    const plain = kind === 'plain';
    const lo = plain ? c.mossPlainLo : c.mossLo, mid = plain ? c.mossPlain : c.moss;
    const [side, sy, top, ty] = plain ? [18, 46, 22, 32] : [19, 44, 22, 30];
    blob(ctx, lo, plain ? 24 : 26, sy, side, side, 3);
    blob(ctx, lo, plain ? 60 : 58, sy, side, side, 5);
    blob(ctx, mid, 42, ty, top, top, 9);
    ctx.fillStyle = lo;
    wobblePath(ctx, plain ? 8 : 9, sy, plain ? 68 : 66, plain ? 22 : 24, 10, 1.2, 13);
    ctx.fill();
    stroke(ctx, BUSH_LINE, c.sumi, 2);
    if (plain) stroke(ctx, PLAIN_LEAVES, c.leaf, 2);
    else stroke(ctx, BUSH_HIGHLIGHT, c.mossHi, 2.4);
  });
}

const ROSE_SPIRAL = new Path2D('M10 10 m-1 0 a1.5 1.5 0 1 1 2.5 1.2 a3 3 0 1 1 -4.6 -2.6 a4.6 4.6 0 1 1 6.8 4.4');
const SMALL_SPIRAL = new Path2D('M10 10 m-0.7 0 a1 1 0 1 1 1.7 0.8 a2 2 0 1 1 -3 -1.7');
const ROSE_LEAVES = new Path2D('M6 14 q-3 -1 -3 -4 q3 0 4 2 Z M14 14 q3 -1 3 -4 q-3 0 -4 2 Z');

/**
 * One rose, in a 20-unit box drawn `px` CSS pixels wide. Variants are the one
 * drawing in three shades and turns, plus a smaller rose with two leaves.
 */
export function drawRose(ctx: CanvasRenderingContext2D, c: Css, px: number, variant: number): void {
  ctx.save();
  ctx.scale(px / 20, px / 20);
  if (variant === 3) {
    ctx.fillStyle = c.roseLeaf;
    ctx.fill(ROSE_LEAVES);
    stroke(ctx, ROSE_LEAVES, c.sumi, 0.8);
    wobbleEllipse(ctx, 10, 10, 5.2, 5.2, 0.4, 23);
    ctx.fillStyle = c.rose;
    ctx.fill();
    ctx.strokeStyle = c.sumi;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    stroke(ctx, SMALL_SPIRAL, c.roseSpiral, 1.1);
  } else {
    const [fill, turn] = ([[c.rose, 0], [c.roseDeep, 120], [c.rosePale, 230]] as const)[variant % 3]!;
    ctx.translate(10, 10);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.translate(-10, -10);
    wobbleEllipse(ctx, 10, 10, 8, 8, 0.5, 19 + variant);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = c.sumi;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    stroke(ctx, ROSE_SPIRAL, c.roseSpiral, 1.2);
  }
  ctx.restore();
}


export type FlyKind = 'player' | 'hint' | 'conflict';

const WING_L = new Path2D('M39 39 C30 28 24 34 28 40 C31 44 36 43 39 41 Z');
const WING_R = new Path2D('M45 39 C54 28 60 34 56 40 C53 44 48 43 45 41 Z');
const WING_VEINS = { left: new Path2D('M37 39 q-4 -4 -7 -3'), right: new Path2D('M47 39 q4 -4 7 -3') } as const;
const RIBS = new Path2D('M35.5 46 q6.5 3 13 0 M35.5 50.5 q6.5 3 13 0');
const ANTENNAE_CURLED = new Path2D('M40.8 35.6 q-1.4 -5 -5 -5.6 q-1.6 0 -1 1.4 M43.2 35.6 q1.4 -5 5 -5.6 q1.6 0 1 1.4');
const ANTENNAE_STRAIGHT = new Path2D('M40.8 35.6 q-1.4 -5 -5 -5.6 M43.2 35.6 q1.4 -5 5 -5.6');
const SHIVER = new Path2D('M23 38 q-4 7 0 14 M17 35 q-6 10 0 20 M61 38 q4 7 0 14 M67 35 q6 10 0 20');

/**
 * The light around a firefly: warm for yours and the hint's, rose for a conflict. The board
 * blends it additively, so it brightens whatever it sits on: the firefly's own tile reads as
 * the light's source.
 */
export function drawFlyGlow(ctx: CanvasRenderingContext2D, c: Css, cell: number, kind: FlyKind): void {
  inUnits(ctx, cell, () => {
    const r = kind === 'hint' ? 24 : 27;
    const g = ctx.createRadialGradient(42, 46, 0, 42, 46, r);
    if (kind === 'conflict') {
      g.addColorStop(0, c.warnGlow);
      g.addColorStop(0.4, `${c.warn}8c`);
      g.addColorStop(1, `${c.warn}00`);
    } else {
      g.addColorStop(0, c.glow);
      g.addColorStop(0.25, `${c.glow}c8`);
      g.addColorStop(0.6, `${c.glowSoft}55`);
      g.addColorStop(1, `${c.glowSoft}00`);
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(42, 46, r, 0, 2 * Math.PI);
    ctx.fill();
  });
}

/** The soft shadow under a firefly. */
export function drawFlyShadow(ctx: CanvasRenderingContext2D, c: Css, cell: number): void {
  inUnits(ctx, cell, () => {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = c.nightDeep;
    ctx.beginPath();
    ctx.ellipse(45, 68, 7, 2.2, 0, 0, 2 * Math.PI);
    ctx.fill();
  });
}

/** One wing, a separate drawing so it can flap about its root. */
export function drawFlyWing(ctx: CanvasRenderingContext2D, c: Css, cell: number, side: 'left' | 'right'): void {
  inUnits(ctx, cell, () => {
    const wing = side === 'left' ? WING_L : WING_R;
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = c.wing;
    ctx.fill(wing);
    ctx.globalAlpha = 1;
    stroke(ctx, wing, c.sumi, 1);
    ctx.globalAlpha = 0.7;
    stroke(ctx, WING_VEINS[side], c.sumi, 0.7);
  });
}

/**
 * Firefly C's body: the glowing tail with lantern ribs, the head and the
 * antennae. Hint: a gold tail. Conflict: a rose tail, straight antennae, and
 * sumi shiver lines either side (shape, so the state never rests on colour).
 */
export function drawFlyBody(ctx: CanvasRenderingContext2D, c: Css, cell: number, kind: FlyKind): void {
  inUnits(ctx, cell, () => {
    const [tail, ribs] = kind === 'hint' ? [c.gold, c.goldEdge] : kind === 'conflict' ? [c.warn, c.roseSpiral] : [c.glow, c.fireflyRib];
    ctx.beginPath();
    ctx.arc(42, 48, 7.5, 0, 2 * Math.PI);
    ctx.fillStyle = tail;
    ctx.fill();
    ctx.strokeStyle = c.sumi;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    stroke(ctx, RIBS, ribs, 1);
    ctx.beginPath();
    ctx.arc(42, 38.5, 3.6, 0, 2 * Math.PI);
    ctx.fillStyle = c.sumi;
    ctx.fill();
    stroke(ctx, kind === 'conflict' ? ANTENNAE_STRAIGHT : ANTENNAE_CURLED, c.sumi, 1);
    if (kind === 'conflict') stroke(ctx, SHIVER, c.sumi, 1.6);
  });
}

/** The hint firefly's marks: a dashed seal-red halo at body height and a small seal with a plus. */
export function drawHintHalo(ctx: CanvasRenderingContext2D, c: Css, cell: number): void {
  inUnits(ctx, cell, () => {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = c.seal;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(42, 44, 25, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = c.seal;
    roundRect(ctx, 63, 6, 15, 15, 2);
    ctx.fill();
    stroke(ctx, new Path2D('M66.5 13.5 h8 M70.5 9.5 v8'), c.onSeal, 2);
  });
}

/**
 * One soft brush stroke along a quadratic curve, `w` units at its widest and tapering to
 * round ends (`tip` units), so it reads as a dab of paint rather than a vector line.
 */
function brushStroke(ctx: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, tip: number): Path2D {
  const N = 18;
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, mt = 1 - t;
    const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
    const len = Math.hypot(dx, dy) || 1;
    // Fuller just after the start (where the brush lands), easing off toward the lift.
    const half = (tip + (w / 2 - tip) * Math.sin(Math.PI * t) ** 0.7 * (1.08 - 0.16 * t)) / len;
    left.push([x - dy * half, y + dx * half]);
    right.push([x + dy * half, y - dx * half]);
  }
  const p = new Path2D();
  p.moveTo(left[0]![0], left[0]![1]);
  for (const [x, y] of left.slice(1)) p.lineTo(x, y);
  p.arc(x1, y1, tip, Math.atan2(left[N]![1] - y1, left[N]![0] - x1), Math.atan2(right[N]![1] - y1, right[N]![0] - x1), true);
  for (const [x, y] of right.reverse().slice(1)) p.lineTo(x, y);
  p.arc(x0, y0, tip, Math.atan2(right.at(-1)![1] - y0, right.at(-1)![0] - x0), Math.atan2(left[0]![1] - y0, left[0]![0] - x0), true);
  p.closePath();
  ctx.fill(p);
  return p;
}

/**
 * The X mark, the same for a hint and the player's own: one hand-drawn coral X in two soft
 * strokes over the tile's face (each a deep-coral edge, the coral body and a wet highlight),
 * with a faint ink shadow so it sits on the paper.
 */
export function drawXMark(ctx: CanvasRenderingContext2D, c: Css, cell: number): void {
  inUnits(ctx, cell, () => {
    // Strokes in the 84-unit tile: the face's centre is (42, 38). The second crosses a touch
    // off-centre and steeper, the way a hand draws it.
    const strokes: [number, number, number, number, number, number][] = [
      [28.5, 24.5, 39, 35, 55, 51.5],
      [55.5, 23.5, 44.5, 36.5, 29.5, 52.5],
    ];
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = c.nightDeep;
    ctx.translate(0.8, 2.2);
    for (const [x0, y0, cx, cy, x1, y1] of strokes) brushStroke(ctx, x0, y0, cx, cy, x1, y1, 10.5, 3.2);
    ctx.restore();
    for (const [x0, y0, cx, cy, x1, y1] of strokes) {
      ctx.fillStyle = c.markDeep;
      brushStroke(ctx, x0, y0, cx, cy, x1, y1, 10.5, 3.2);
      ctx.fillStyle = c.mark;
      brushStroke(ctx, x0 + 0.3, y0 + 0.2, cx, cy - 0.4, x1 - 0.3, y1 - 0.4, 7.6, 2.1);
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = c.markLight;
      // The highlight rides the upper edge of the stroke's first half, where the paint is wettest.
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      brushStroke(ctx, x0 + 0.8, y0 - 0.6, (x0 + mx) / 2, (y0 + my) / 2 - 1.6, mx, my - 1.8, 2.2, 0.7);
      ctx.restore();
    }
  });
}

/** A grain of pollen for the puff as an X lifts away: a soft warm dot, `px` CSS pixels wide. */
export function drawPollen(ctx: CanvasRenderingContext2D, c: Css, px: number): void {
  const r = px / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, c.pollen);
  g.addColorStop(0.45, c.pollen);
  g.addColorStop(0.7, `${c.pollen}80`);
  g.addColorStop(1, `${c.pollen}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, px, px);
}

/** A lit tile under fireflies that see each other: no warm centre, soft rose hatching. */
export function drawConflictTile(ctx: CanvasRenderingContext2D, c: Css, cell: number): void {
  inUnits(ctx, cell, () => {
    card(ctx, c.paper, c.goldEdge);
    wash(ctx, c.gold, 6, 6, 72, 66, 5, 1.6, 7);
    ctx.save();
    wobblePath(ctx, 6, 6, 72, 66, 5, 1.6, 7);
    ctx.clip();
    ctx.globalAlpha = 0.45;
    stroke(ctx, new Path2D('M6 22 L22 6 M6 40 L40 6 M6 58 L58 6 M12 70 L76 6 M30 70 L76 24 M48 70 L76 42 M66 70 L76 60'), c.warnHatch, 1.6);
    ctx.restore();
    ctx.strokeStyle = c.sumi;
    ctx.lineWidth = 2;
    roundRect(ctx, 1, 1, 82, 76, 6);
    ctx.stroke();
  });
}

/** A fallen or rising rose petal, `px` CSS pixels wide (a soft rose ellipse with an ink edge). */
export function drawPetal(ctx: CanvasRenderingContext2D, c: Css, px: number): void {
  ctx.save();
  ctx.scale(px / 10, px / 10);
  ctx.beginPath();
  ctx.ellipse(5, 5, 4, 2.4, -0.5, 0, 2 * Math.PI);
  ctx.fillStyle = c.rose;
  ctx.fill();
  ctx.strokeStyle = c.roseSpiral;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();
}

/**
 * A spark of light rising from a blooming bush, `px` CSS pixels wide: a small hard warm-white
 * core in a short soft halo, so it reads as a point of light (the board blends it additively),
 * not a smudge.
 */
export function drawSpark(ctx: CanvasRenderingContext2D, c: Css, px: number): void {
  const r = px / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, c.glow);
  g.addColorStop(0.14, c.glow);
  g.addColorStop(0.24, `${c.glowSoft}a0`);
  g.addColorStop(0.45, `${c.gold}1c`);
  g.addColorStop(1, `${c.gold}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, px, px);
}

/** A firefly mote: a small warm light that fades out at its edge. */
export function drawMote(ctx: CanvasRenderingContext2D, c: Css, px: number): void {
  const r = px / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, c.glow);
  g.addColorStop(0.4, `${c.glowSoft}99`);
  g.addColorStop(1, `${c.glowSoft}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, px, px);
}
