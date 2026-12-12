// Board look, round 1: the pieces each take needs that the game doesn't have yet. All drawn in the
// board's 84-unit tile space (`UNIT`): a face 82 × 76 at (1, 1) with a 7-unit front edge. Ink takes
// use the game's tokens (`c`); the flat takes use the island's Rose Bed palette (`m`, the
// `--mock-*` values in index.html, from garden-worlds.md section 6).
import type { Css } from '../../apps/game/src/view/art/pieces.ts';
import { blockerCard, warnBorder } from '../../apps/game/src/view/art/pieces.ts';
import { wobbleEllipse } from '../../apps/game/src/view/art/textures.ts';

export type Mock = Record<
  'outline' | 'grass' | 'grassAlt' | 'nightGrass' | 'nightGrassAlt' | 'stone' | 'stoneLo' | 'path' | 'lit' | 'litAlt' |
  'kerb' | 'kerbLo' | 'soil' | 'leaf' | 'leafLo' | 'leafDeep' | 'leafDeepLo' | 'bloom1' | 'bloom2' | 'bloom3' |
  'cap' | 'capLo' | 'stem' | 'dry' | 'dryLo' | 'shadow' | 'plinth1' | 'plinth1Lo' | 'plinth2' | 'plinth2Lo' | 'plinth3' | 'plinth3Lo',
  string
>;

export function readMock(): Mock {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(`--mock-${n.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}`).trim();
  const keys = ['outline', 'grass', 'grassAlt', 'nightGrass', 'nightGrassAlt', 'stone', 'stoneLo', 'path', 'lit', 'litAlt', 'kerb', 'kerbLo', 'soil', 'leaf', 'leafLo', 'leafDeep', 'leafDeepLo', 'bloom1', 'bloom2', 'bloom3', 'cap', 'capLo', 'stem', 'dry', 'dryLo', 'shadow', 'plinth1', 'plinth1Lo', 'plinth2', 'plinth2Lo', 'plinth3', 'plinth3Lo'] as const;
  return Object.fromEntries(keys.map((k) => [k, v(k)])) as Mock;
}

export type State = 'under' | 'met' | 'over';

/** Where each new piece writes its number and dots, in units. */
export const INK_BUSH_LAYOUT: Record<State, { numberY: number; dotsY: number }> = {
  under: { numberY: 45, dotsY: 69 }, met: { numberY: 45, dotsY: 69 }, over: { numberY: 50, dotsY: 70 },
};
export const FLAT_LAYOUT = { bush: { numberY: 42, dotsY: 68 }, mushroom: { numberY: 30, dotsY: 68 } } as const;

// ---------- Take B: today's ink, the bush rebuilt like the mushroom ----------

interface Ball { x: number; y: number; r: number }
/** Back to front: two shrubs behind, one great shrub in front for the number. */
const SHRUBS: readonly Ball[] = [{ x: 22, y: 34, r: 15 }, { x: 62, y: 31, r: 16 }, { x: 43, y: 22, r: 12 }, { x: 42, y: 44, r: 23 }];

/**
 * One shrub at the tiles' angle: a dark sliver underneath, the leaf mass squashed to 0.8, a lighter
 * crown toward the upper left (the island's light), the ink line and two leaf flicks.
 */
function inkShrub(ctx: CanvasRenderingContext2D, c: Css, b: Ball, seed: number, wilted: boolean): void {
  const [lo, mid, hi] = wilted ? [c.wiltLo, c.wilt, c.wilt] : [c.mossLo, c.moss, c.mossHi];
  const ry = b.r * 0.8;
  ctx.fillStyle = c.mossPlainLo;
  wobbleEllipse(ctx, b.x, b.y + ry * 0.22, b.r * 0.98, ry, 0.9, seed + 1);
  ctx.fill();
  wobbleEllipse(ctx, b.x, b.y, b.r, ry, 1.1, seed);
  ctx.fillStyle = lo;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = mid;
  wobbleEllipse(ctx, b.x - b.r * 0.18, b.y - ry * 0.2, b.r * 0.82, ry * 0.72, 1.2, seed + 2);
  ctx.fill();
  ctx.restore();
  wobbleEllipse(ctx, b.x, b.y, b.r, ry, 1.1, seed);
  ctx.strokeStyle = c.sumi;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = hi;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (wilted) {
    // Creases that droop: the shrub has gone limp where it stands.
    ctx.moveTo(b.x - b.r * 0.4, b.y - ry * 0.1); ctx.quadraticCurveTo(b.x - b.r * 0.2, b.y + ry * 0.3, b.x - b.r * 0.05, b.y + ry * 0.45);
    ctx.moveTo(b.x + b.r * 0.35, b.y - ry * 0.15); ctx.quadraticCurveTo(b.x + b.r * 0.2, b.y + ry * 0.25, b.x + b.r * 0.3, b.y + ry * 0.5);
  } else {
    ctx.moveTo(b.x - b.r * 0.55, b.y - ry * 0.25); ctx.quadraticCurveTo(b.x - b.r * 0.35, b.y - ry * 0.6, b.x - b.r * 0.05, b.y - ry * 0.62);
    ctx.moveTo(b.x + b.r * 0.15, b.y - ry * 0.45); ctx.quadraticCurveTo(b.x + b.r * 0.35, b.y - ry * 0.55, b.x + b.r * 0.5, b.y - ry * 0.35);
  }
  ctx.stroke();
}

export function drawInkBush(ctx: CanvasRenderingContext2D, c: Css, state: State): void {
  const wilted = state === 'over';
  blockerCard(ctx, c);
  if (wilted) warnBorder(ctx, c);
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = c.nightDeep;
  ctx.beginPath();
  ctx.ellipse(42, 64, 33, 7, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  SHRUBS.forEach((b, k) => {
    const s = wilted ? { x: b.x, y: b.y + (k === 3 ? 6 : 8), r: b.r * (k === 3 ? 0.9 : 0.8) } : b;
    inkShrub(ctx, c, s, 40 + k * 7, wilted);
  });
  if (wilted) {
    for (const [x, y, a] of [[14, 70, -25], [72, 18, 30], [66, 70, 10]] as const) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((a * Math.PI) / 180);
      ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 2, 0, 0, 2 * Math.PI); ctx.fillStyle = c.rose; ctx.fill(); ctx.restore();
    }
  }
}
/** Where take B's roses sit: on the back shrubs, clear of the number on the great one. */
export const INK_ROSE_SLOTS = [{ x: 9, y: 22, size: 14 }, { x: 58, y: 17, size: 15 }, { x: 64, y: 40, size: 12 }] as const;

// ---------- The flat takes: island colour, the soft outline, light from the upper left ----------

/** A round prop the island's way: the lit left half and the shaded right half, a soft outline. */
function flatBall(ctx: CanvasRenderingContext2D, m: Mock, x: number, y: number, r: number, lit: string, shade: string, line = 1.3): void {
  const ry = r * 0.86;
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.22, y - ry * 0.12, r * 0.86, ry * 0.95, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, 2 * Math.PI);
  ctx.strokeStyle = m.outline;
  ctx.lineWidth = line;
  ctx.stroke();
}

function flatShadow(ctx: CanvasRenderingContext2D, m: Mock, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = m.shadow;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

/** A raised bed the island's way: a kerb 4 units up with soil inside, front face in shade. */
export function flatBed(ctx: CanvasRenderingContext2D, m: Mock, x: number, y: number, w: number, h: number): void {
  const lift = 4;
  ctx.fillStyle = m.kerbLo;
  ctx.fillRect(x, y + h - lift, w, lift);
  ctx.fillStyle = m.kerb;
  ctx.beginPath(); ctx.roundRect(x, y - lift, w, h, 3); ctx.fill();
  ctx.fillStyle = m.soil;
  ctx.beginPath(); ctx.roundRect(x + 3, y - lift + 3, w - 6, h - 6, 2); ctx.fill();
  ctx.strokeStyle = m.outline;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y - lift, w, h + lift, 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + h - lift); ctx.lineTo(x + w, y + h - lift); ctx.stroke();
}

/** The flat bush: three round shrubs on a bed, blooms when happy, greyed and smaller when too many. */
export function drawFlatBush(ctx: CanvasRenderingContext2D, m: Mock, state: State | 'plain', bed: boolean): void {
  if (bed) flatBed(ctx, m, 6, 10, 72, 64);
  const over = state === 'over';
  const [lit, shade] = over ? [m.dry, m.dryLo] : [m.leafDeep, m.leafDeepLo];
  const [bl, bs] = over ? [m.dry, m.dryLo] : [m.leaf, m.leafLo];
  const k = over ? 0.82 : 1;
  flatShadow(ctx, m, 42, 62, 30 * k, 6);
  flatBall(ctx, m, 22, 36 + (over ? 6 : 0), 14 * k, bl, bs);
  flatBall(ctx, m, 62, 33 + (over ? 6 : 0), 15 * k, bl, bs);
  flatBall(ctx, m, 42, 42 + (over ? 5 : 0), 23 * k, lit, shade, 1.4);
  if (state === 'met') {
    for (const [x, y, col] of [[17, 29, m.bloom1], [27, 39, m.bloom3], [58, 26, m.bloom2], [68, 37, m.bloom1], [64, 30, m.bloom3]] as const) {
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 2 * Math.PI); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = m.outline; ctx.lineWidth = 0.6; ctx.stroke();
    }
  }
}

/** The flat mushroom: the cottage's spotted cap, small, with two little ones beside it. */
export function drawFlatMushroom(ctx: CanvasRenderingContext2D, m: Mock, state: State, bed: boolean): void {
  if (bed) flatBed(ctx, m, 6, 10, 72, 64);
  const over = state === 'over';
  const [cap, capLo] = over ? [m.dry, m.dryLo] : [m.cap, m.capLo];
  flatShadow(ctx, m, 42, 64, 30, 6);
  const shroom = (x: number, base: number, r: number, h: number, big: boolean) => {
    const top = base - h;
    ctx.fillStyle = m.stem;
    ctx.beginPath(); ctx.roundRect(x - r * 0.2, top, r * 0.4, h, r * 0.12); ctx.fill();
    ctx.strokeStyle = m.outline; ctx.lineWidth = 1.1; ctx.stroke();
    // The cap: a dome, lit on the left, its rim a flat line (the cottage's cap).
    const dome = new Path2D();
    dome.moveTo(x - r, top + r * 0.18);
    dome.bezierCurveTo(x - r, top - r * 0.9, x + r, top - r * 0.9, x + r, top + r * 0.18);
    dome.quadraticCurveTo(x, top + r * 0.42, x - r, top + r * 0.18);
    ctx.fillStyle = capLo; ctx.fill(dome);
    ctx.save(); ctx.clip(dome); ctx.fillStyle = cap; ctx.fillRect(x - r - 1, top - r, r * 1.3, r * 2); ctx.restore();
    if (!over || big) {
      ctx.fillStyle = over ? m.dryLo : m.stem;
      const spots = big ? [[-0.55, -0.05, 0.13], [-0.1, -0.42, 0.11], [0.5, -0.12, 0.14], [0.15, 0.08, 0.08], [-0.75, 0.08, 0.07]] : [[-0.3, -0.2, 0.18], [0.35, -0.1, 0.15]];
      for (const [dx, dy, s] of spots) {
        if (big && Math.abs(dx!) < 0.3 && Math.abs(dy! + 0.1) < 0.35) continue; // room for the number
        ctx.beginPath(); ctx.ellipse(x + dx! * r, top + dy! * r, s! * r, s! * r * 0.8, 0, 0, 2 * Math.PI); ctx.fill();
      }
    }
    ctx.strokeStyle = m.outline; ctx.lineWidth = big ? 1.5 : 1.1; ctx.stroke(dome);
  };
  shroom(16, 58, 9, 10, false);
  shroom(68, 54, 10, 12, false);
  const k = over ? 0.86 : 1;
  shroom(42, 62, 27 * k, 26 * k, true);
}

/** A flat firefly: the same shapes as the game's, lined in the world's outline instead of sumi. */
export function drawFlatFly(ctx: CanvasRenderingContext2D, c: Css, m: Mock): void {
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = m.shadow;
  ctx.beginPath(); ctx.ellipse(45, 68, 7, 2.2, 0, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
  for (const w of [new Path2D('M39 39 C30 28 24 34 28 40 C31 44 36 43 39 41 Z'), new Path2D('M45 39 C54 28 60 34 56 40 C53 44 48 43 45 41 Z')]) {
    ctx.globalAlpha = 0.8; ctx.fillStyle = c.wing; ctx.fill(w); ctx.globalAlpha = 1;
    ctx.strokeStyle = m.outline; ctx.lineWidth = 1; ctx.stroke(w);
  }
  ctx.beginPath(); ctx.arc(42, 48, 7.5, 0, 2 * Math.PI);
  ctx.fillStyle = c.glow; ctx.fill(); ctx.strokeStyle = m.outline; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.fillStyle = c.gold; ctx.fillRect(43, 40, 9, 16); ctx.restore();
  ctx.beginPath(); ctx.arc(42, 38.5, 3.6, 0, 2 * Math.PI); ctx.fillStyle = m.outline; ctx.fill();
  ctx.strokeStyle = m.outline; ctx.lineWidth = 1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(40.8, 35.6); ctx.quadraticCurveTo(39.4, 30.6, 35.8, 30); ctx.moveTo(43.2, 35.6); ctx.quadraticCurveTo(44.6, 30.6, 48.2, 30); ctx.stroke();
}

/**
 * Take C's tile: a block the island's way. Flat top (night lawn, or warm lit lawn), a stone face
 * for the front edge, the soft outline round it, a light rim on the front of the top.
 */
export function drawBlock(ctx: CanvasRenderingContext2D, m: Mock, top: string): void {
  ctx.fillStyle = m.stone;
  ctx.beginPath(); ctx.roundRect(1, 8, 82, 76, 5); ctx.fill();
  ctx.fillStyle = m.stoneLo;
  ctx.fillRect(56, 77, 26, 6.5);
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.roundRect(1, 1, 82, 76, 5); ctx.fill();
  ctx.strokeStyle = '#ffffff52'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(4, 76.4); ctx.lineTo(80, 76.4); ctx.stroke();
  ctx.strokeStyle = m.outline; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(1, 1, 82, 82.5, 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1, 77); ctx.lineTo(83, 77); ctx.stroke();
}
