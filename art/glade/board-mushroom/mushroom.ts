/**
 * Mock drawings of the board mushroom (Mushroom Glade plan, decision 1). Reference only: slice A1
 * ports the picked take into `apps/game/src/view/art/pieces.ts` with real tokens. Drawn in the
 * board's 84-unit tile space, on the game's own dark card, so it sits beside the bush as it would
 * on the board.
 */
import type { Palette } from '../../../apps/game/src/view/theme.ts';
import { wobbleEllipse } from '../../../apps/game/src/view/art/textures.ts';

type Css = Palette['css'];

/** The mock's mushroom colours (assets.md "fungus"), read from the page's CSS like the tokens. */
export type Fungus = {
  rust: string; rustLo: string; lilac: string; lilacLo: string; orange: string; orangeLo: string;
  pink: string; sage: string; grey: string; greyLo: string; stem: string; stemLo: string; gill: string; spore: string; sporeWash: string;
};

export function readFungus(): Fungus {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(`--mock-${n}`).trim();
  return {
    rust: v('rust'), rustLo: v('rust-lo'), lilac: v('lilac'), lilacLo: v('lilac-lo'), orange: v('orange'),
    orangeLo: v('orange-lo'), pink: v('pink'), sage: v('sage'), grey: v('grey'), greyLo: v('grey-lo'), stem: v('stem'), stemLo: v('stem-lo'),
    gill: v('gill'), spore: v('spore'), sporeWash: v('spore-wash'),
  };
}

export type State = 'neutral' | 'happy' | 'over';
export type Take = 'cluster' | 'great';

type Cap = 'broad' | 'cone' | 'bolete' | 'dome';
type Shroom = {
  x: number; y: number; h: number; w: number; rx: number; ry: number; cap: Cap; fill: string; lo: string;
  /** Lean when slumped, radians (outward). */ lean: number; ring?: boolean; spots?: boolean;
};

function ink(ctx: CanvasRenderingContext2D, c: Css, width: number): void {
  ctx.strokeStyle = c.sumi;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function inkPath(ctx: CanvasRenderingContext2D, c: Css, p: Path2D, width: number): void {
  ctx.strokeStyle = c.sumi;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke(p);
}

function moss(ctx: CanvasRenderingContext2D, c: Css, y: number): void {
  for (const [x, rx, seed] of [[16, 12, 3], [34, 13, 5], [52, 13, 7], [68, 11, 9]] as const) {
    wobbleEllipse(ctx, x, y, rx, 7, 1.2, seed);
    ctx.fillStyle = c.mossLo;
    ctx.fill();
  }
  ctx.strokeStyle = c.mossHi;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, y - 2); ctx.quadraticCurveTo(14, y - 6, 18, y - 3);
  ctx.moveTo(56, y - 3); ctx.quadraticCurveTo(60, y - 7, 64, y - 3);
  ctx.stroke();
}

/** One mushroom, base at (x, y). Slumped: it leans out, its stem shortens and its cap droops. */
function shroom(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, m: Shroom, state: State, seed: number): void {
  const slump = state === 'over';
  ctx.save();
  ctx.translate(m.x, m.y);
  if (slump) ctx.rotate(m.lean);
  const h = slump ? m.h * 0.72 : m.h;
  // Stem: a soft taper, wider at the foot.
  ctx.beginPath();
  ctx.moveTo(-m.w / 2 - 1, 0);
  ctx.quadraticCurveTo(-m.w / 2 + 1, -h / 2, -m.w / 2 + 0.5, -h);
  ctx.lineTo(m.w / 2 - 0.5, -h);
  ctx.quadraticCurveTo(m.w / 2 - 1, -h / 2, m.w / 2 + 1, 0);
  ctx.closePath();
  ctx.fillStyle = f.stem;
  ctx.fill();
  ink(ctx, c, 1.2);
  ctx.beginPath();
  ctx.moveTo(m.w / 2 - 2, -h * 0.85); ctx.quadraticCurveTo(m.w / 2 - 1.5, -h * 0.4, m.w / 2 - 0.5, -1);
  ctx.strokeStyle = f.stemLo; ctx.lineWidth = 1.6; ctx.stroke();
  if (m.ring) {
    // The frilled ring, a little skirt under the cap.
    const ry = -h + 6;
    ctx.beginPath();
    ctx.moveTo(-m.w / 2 - 2, ry);
    for (let k = 0; k <= 6; k++) ctx.quadraticCurveTo(-m.w / 2 - 2 + (k + 0.5) * ((m.w + 4) / 7), ry + 4.5, -m.w / 2 - 2 + (k + 1) * ((m.w + 4) / 7), ry + 1.5);
    ctx.lineTo(m.w / 2 + 2, ry - 2);
    ctx.lineTo(-m.w / 2 - 2, ry - 2);
    ctx.closePath();
    ctx.fillStyle = f.stem; ctx.fill(); ink(ctx, c, 1);
  }
  ctx.translate(0, -h);
  if (slump) ctx.rotate(m.lean * 0.6);
  cap(ctx, c, f, m, slump, seed);
  ctx.restore();
}

function cap(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, m: Shroom, droop: boolean, seed: number): void {
  const { rx, ry } = m;
  const edge = droop ? ry * 0.55 : 0; // a drooping cap's rim hangs below its gills
  if (m.cap === 'broad' || m.cap === 'bolete' || m.cap === 'dome') {
    if (m.cap === 'broad') {
      // Gills: the pale underside, lines fanning to the stem.
      ctx.beginPath();
      ctx.ellipse(0, edge * 0.5, rx * 0.96, ry * 0.36, 0, 0, Math.PI);
      ctx.fillStyle = f.gill; ctx.fill(); ink(ctx, c, 1);
      ctx.beginPath();
      for (let k = -5; k <= 5; k++) {
        if (k === 0) continue;
        const gx = (k / 5.6) * rx * 0.92;
        ctx.moveTo(gx * 0.18, edge * 0.5 + 1);
        ctx.lineTo(gx, edge * 0.5 + ry * 0.3 * Math.sqrt(1 - (gx / rx) ** 2));
      }
      ctx.strokeStyle = f.stemLo; ctx.lineWidth = 0.9; ctx.stroke();
    } else if (m.cap === 'bolete') {
      ctx.beginPath();
      ctx.ellipse(0, edge * 0.5, rx * 0.9, ry * 0.3, 0, 0, Math.PI);
      ctx.fillStyle = f.sage; ctx.fill(); ink(ctx, c, 1);
    }
    // The cap: a dome whose rim curls down when it droops.
    const shape = new Path2D();
    shape.moveTo(-rx, edge);
    shape.bezierCurveTo(-rx, -ry * 1.25, rx, -ry * 1.25, rx, edge);
    shape.quadraticCurveTo(0, edge - ry * 0.28, -rx, edge);
    shape.closePath();
    ctx.fillStyle = m.fill; ctx.fill(shape);
    ctx.save(); ctx.clip(shape);
    wobbleEllipse(ctx, rx * 0.3, edge - ry * 0.05, rx * 0.95, ry * 0.75, 0.8, seed);
    ctx.fillStyle = m.lo; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
    inkPath(ctx, c, shape, m.cap === 'broad' ? 1.8 : 1.3);
    if (m.spots) {
      for (const [sx, sy, r] of [[-0.62, -0.32, 0.09], [0.58, -0.4, 0.08], [-0.2, -0.78, 0.07], [0.3, -0.8, 0.06], [0.8, -0.05, 0.06], [-0.85, -0.02, 0.05]] as const) {
        wobbleEllipse(ctx, sx * rx, edge * 0.4 + sy * ry, r * rx, r * rx * 0.8, 0.3, seed + sx * 10);
        ctx.fillStyle = f.stem; ctx.fill();
      }
    }
    // A highlight stroke along the crown.
    ctx.beginPath();
    ctx.ellipse(-rx * 0.25, -ry * 0.55, rx * 0.4, ry * 0.25, -0.35, Math.PI * 1.1, Math.PI * 1.6);
    ctx.strokeStyle = c.paper; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1;
  } else {
    // A cone (liberty-cap shape): curved sides to a nipple tip.
    const shape = new Path2D();
    shape.moveTo(-rx, edge * 0.6);
    shape.quadraticCurveTo(-rx * 0.9, -ry * 0.7, -1, -ry);
    shape.quadraticCurveTo(0, -ry - 2.5, 1, -ry);
    shape.quadraticCurveTo(rx * 0.9, -ry * 0.7, rx, edge * 0.6);
    shape.quadraticCurveTo(0, edge * 0.6 + 2.5, -rx, edge * 0.6);
    shape.closePath();
    ctx.fillStyle = m.fill; ctx.fill(shape);
    ctx.save(); ctx.clip(shape);
    ctx.fillStyle = m.lo; ctx.globalAlpha = 0.6; ctx.fillRect(rx * 0.15, -ry - 3, rx, ry + 6); ctx.globalAlpha = 1;
    ctx.restore();
    inkPath(ctx, c, shape, 1.2);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.5, -ry * 0.15); ctx.quadraticCurveTo(-rx * 0.35, -ry * 0.6, -1, -ry * 0.85);
    ctx.strokeStyle = c.paper; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalAlpha = 1;
  }
}

function cluster(f: Fungus, take: Take): { back: Shroom[]; hero: Shroom; front: Shroom[] } {
  if (take === 'great') {
    return {
      back: [{ x: 70, y: 66, h: 12, w: 4, rx: 5, ry: 6, cap: 'dome', fill: f.pink, lo: f.pink, lean: 0.6 }],
      hero: { x: 42, y: 66, h: 20, w: 13, rx: 32, ry: 21, cap: 'dome', fill: f.rust, lo: f.rustLo, lean: -0.3, spots: true },
      front: [
        { x: 13, y: 75, h: 8, w: 3.5, rx: 5.5, ry: 4.5, cap: 'dome', fill: f.orange, lo: f.orangeLo, lean: -0.7 },
        { x: 73, y: 76, h: 6, w: 3, rx: 4, ry: 3.5, cap: 'dome', fill: f.sage, lo: f.sage, lean: 0.7 },
      ],
    };
  }
  return {
    back: [
      { x: 14, y: 62, h: 20, w: 4, rx: 7, ry: 13, cap: 'cone', fill: f.lilac, lo: f.lilacLo, lean: -0.6 },
      { x: 25, y: 60, h: 18, w: 3, rx: 4, ry: 7, cap: 'cone', fill: f.lilac, lo: f.lilacLo, lean: -0.5 },
      { x: 66, y: 54, h: 26, w: 3, rx: 5, ry: 4, cap: 'dome', fill: f.pink, lo: f.pink, lean: 0.5 },
    ],
    hero: { x: 42, y: 66, h: 21, w: 10, rx: 28, ry: 14, cap: 'broad', fill: f.rust, lo: f.rustLo, lean: -0.25, ring: true },
    front: [
      { x: 70, y: 66, h: 10, w: 8, rx: 10, ry: 8, cap: 'bolete', fill: f.orange, lo: f.orangeLo, lean: 0.55 },
      { x: 13, y: 76, h: 7, w: 3, rx: 5, ry: 4, cap: 'dome', fill: f.pink, lo: f.pink, lean: -0.7 },
      { x: 75, y: 77, h: 5, w: 2.5, rx: 3.5, ry: 3, cap: 'dome', fill: f.sage, lo: f.sage, lean: 0.6 },
    ],
  };
}

/** Where the number sits on each take's hero cap, in units. */
export const NUMBER_Y: Record<Take, number> = { cluster: 33, great: 33 };
/** The dot row (fireflies wanted and had). */
export const DOTS_Y = 67;

/**
 * The mushroom on its dark card (the card itself comes from `drawBush`'s helpers via the caller),
 * with no number: the caller writes it as the board writes a bush's.
 */
export function drawMushroom(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, take: Take, state: State): void {
  const { back, hero, front } = cluster(f, take);
  if (state === 'over') {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = c.warn;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(4, 4, 76, 70, 5); ctx.stroke();
    ctx.restore();
  }
  back.forEach((m, k) => shroom(ctx, c, f, m, state, 11 + k));
  shroom(ctx, c, f, hero, state, 5);
  moss(ctx, c, 68);
  front.forEach((m, k) => shroom(ctx, c, f, m, state, 21 + k));
  if (state === 'happy') {
    // Gold speckles on the caps, and spores puffing up out of the cluster.
    for (const [x, y, r] of [[30, 26, 1.6], [52, 24, 1.4], [60, 31, 1.2], [24, 33, 1.1], [44, 21, 1.1], [68, 49, 1.2], [13, 41, 1]] as const) {
      ctx.beginPath(); ctx.arc(x, take === 'great' ? y - 3 : y, r, 0, 2 * Math.PI); ctx.fillStyle = c.gold; ctx.fill();
    }
    for (const [x, y, r] of [[18, 12, 2.2], [26, 6, 1.5], [62, 9, 2], [70, 16, 1.4], [44, 7, 1.3], [8, 22, 1.2], [76, 28, 1.6], [53, 4, 1]] as const) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, `${f.spore}cc`); g.addColorStop(1, `${f.spore}00`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 2 * Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = f.spore; ctx.fill();
    }
  }
}

export type Glow = 'wash' | 'spores' | 'threads';

/**
 * The counting area on one side tile: `dir` points from the mushroom to this tile
 * (0 up, 1 right, 2 down, 3 left). Drawn over the tile, in units.
 */
export function drawSideGlow(ctx: CanvasRenderingContext2D, c: Css, f: Fungus, glow: Glow, dir: number, gapUnits = 5): void {
  const [dx, dy] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[dir]!;
  // The near edge of this tile, toward the mushroom.
  const nx = 42 - dx * 42, ny = 39 - dy * 39;
  if (glow === 'wash') {
    const g = ctx.createRadialGradient(nx, ny, 4, nx, ny, 70);
    g.addColorStop(0, `${f.sporeWash}b0`);
    g.addColorStop(0.55, `${f.sporeWash}55`);
    g.addColorStop(1, `${f.sporeWash}00`);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(1, 1, 82, 76, 6); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(0, 0, 84, 84);
    ctx.restore();
    ctx.save();
    ctx.setLineDash([2, 5]);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.roundRect(5, 5, 74, 68, 5);
    ctx.strokeStyle = f.lilacLo; ctx.lineWidth = 3.6; ctx.stroke();
    ctx.strokeStyle = f.spore; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  } else if (glow === 'spores') {
    // A puff of spores drifts off the mushroom's own cap like a breath of smoke: a soft mist
    // that widens and fades along a gently curving path, with loose motes scattered through it.
    // Seeded, so a garden always looks the same. Units are this side tile's: the mushroom's centre
    // is a tile and a gap back.
    const sx = 42 - dx * (84 + gapUnits) + dx * 22, sy = 39 - dy * (84 + gapUnits) + dy * 18;
    const ex = 42 + dx * 22, ey = 39 + dy * 20;
    const rand = seeded(17 + dir * 101);
    const curl = (rand() < 0.5 ? -1 : 1) * (3 + rand() * 3);
    const along = (t: number, side: number): [number, number] => {
      const off = side + Math.sin(t * Math.PI * 1.2) * curl;
      return [sx + (ex - sx) * t - dy * off, sy + (ey - sy) * t + dx * off];
    };
    const spread = (t: number) => 3 + t * 26;
    // The mist: overlapping soft puffs, faint, widening, fading at the far end.
    for (let k = 0; k < 11; k++) {
      const t = 0.04 + (k / 10) * 0.96;
      const [x, y] = along(t, (rand() - 0.5) * spread(t) * 0.6);
      const r = 6 + t * 22 + rand() * 4;
      const a = Math.round((0.42 - t * 0.2) * 255).toString(16).padStart(2, '0');
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `${f.sporeWash}${a}`); g.addColorStop(1, `${f.sporeWash}00`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
    }
    // The motes: denser near the cap, loosening as they drift; a few catch the light.
    for (let k = 0; k < 72; k++) {
      const t = Math.pow(rand(), 0.75);
      const side = (rand() + rand() + rand() - 1.5) * spread(t) * 1.15;
      const [x, y] = along(t, side);
      const r = (0.5 + rand() * 1.0) * (0.75 + t * 0.55);
      const fade = 1 - Math.pow(t, 3) * 0.7;
      mote(ctx, f, x, y, r, fade * (0.55 + rand() * 0.45), rand() < 0.12);
    }
  } else {
    // Threads of mycelium cross the gap and creep into the tile, branching, with a faint glow.
    const path = new Path2D();
    const pt = (t: number, off: number): [number, number] => [nx + (42 - nx) * t + off * Math.abs(dy), ny + (39 - ny) * t + off * Math.abs(dx)];
    for (const [off, phase, reach] of [[-9, 0, 0.95], [0, 2, 1.15], [9, 4, 0.9]] as const) {
      const steps = 14;
      for (let k = 0; k <= steps; k++) {
        const t = -0.12 + (reach + 0.12) * (k / steps);
        const [x, y] = pt(t, off + Math.sin(phase + t * 9) * 2.2);
        if (k === 0) path.moveTo(x, y); else path.lineTo(x, y);
      }
      for (const [t, side] of [[0.45, 1], [0.7, -1]] as const) {
        const [x0, y0] = pt(t, off + Math.sin(phase + t * 9) * 2.2);
        const [x1, y1] = pt(t + 0.14, off + side * 7);
        path.moveTo(x0, y0); path.quadraticCurveTo(x0 + (x1 - x0) * 0.3 + side * 2, y0 + (y1 - y0) * 0.6, x1, y1);
      }
    }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = `${f.sporeWash}66`; ctx.lineWidth = 5; ctx.stroke(path);
    ctx.strokeStyle = f.lilacLo; ctx.lineWidth = 2.2; ctx.stroke(path);
    ctx.strokeStyle = f.spore; ctx.lineWidth = 1.1; ctx.stroke(path);
    ctx.restore();
    void c;
  }
}

/** A small seeded random source (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One spore: a soft glowing speck, no outline; a bright one gets a wider halo. */
function mote(ctx: CanvasRenderingContext2D, f: Fungus, x: number, y: number, r: number, alpha: number, bright: boolean): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const halo = r * (bright ? 4.5 : 2.6);
  const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
  g.addColorStop(0, `${f.spore}${bright ? 'dd' : '99'}`); g.addColorStop(1, `${f.spore}00`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, halo, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = f.spore; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  // A hair of deeper lilac under the speck, so it still reads on a lit tile.
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = f.lilacLo; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.restore();
}

function dot(ctx: CanvasRenderingContext2D, f: Fungus, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
  g.addColorStop(0, `${f.spore}aa`); g.addColorStop(1, `${f.spore}00`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 2 * Math.PI); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = f.spore; ctx.fill();
  ctx.strokeStyle = f.lilacLo; ctx.lineWidth = 0.9; ctx.stroke();
}
