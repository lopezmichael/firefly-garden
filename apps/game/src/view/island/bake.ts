/**
 * Paints island shapes (`paint.ts`) on a 2D canvas with Path2D, colours read from theme.css by
 * token name. `bake` draws everything that stands still into an offscreen canvas once per size;
 * the scene copies it each frame and paints only the moving parts on top.
 */

import { FADE_STOPS, GLOW_STOPS, isGlow } from './paint.ts';
import type { GlowShape, PathShape, Shape, Token } from './paint.ts';
import type { Frame } from './island.ts';

export type Colors = (t: Token) => string;

/** `#rgb` or `#rrggbb` (the minifier shortens tokens) → `#rrggbb`. */
function hex6(v: string): string {
  const s = v.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  return short ? `#${short[1]!.repeat(2)}${short[2]!.repeat(2)}${short[3]!.repeat(2)}` : s;
}

/** Reads `--ff-<token>` from the page's styles, once per token. */
export function readColors(root: Element = document.documentElement): Colors {
  const style = getComputedStyle(root);
  const cache = new Map<Token, string>();
  return (t) => {
    let v = cache.get(t);
    if (v === undefined) {
      v = hex6(style.getPropertyValue(`--ff-${t}`));
      if (!/^#[0-9a-f]{6}$/.test(v)) throw new Error(`theme token --ff-${t} must be a hex colour, got "${v}"`);
      cache.set(t, v);
    }
    return v;
  };
}

/** A colour with an alpha, as #rrggbbaa. */
const withAlpha = (hex: string, a: number): string => `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0')}`;

const paths = new Map<string, Path2D>();
function pathOf(d: string, cache: boolean): Path2D {
  if (!cache) return new Path2D(d);
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    // The cache only helps within a bake and the scene's few moving parts; keep it small.
    if (paths.size > 4000) paths.clear();
    paths.set(d, p);
  }
  return p;
}

function paintGlow(g: CanvasRenderingContext2D, s: GlowShape, color: Colors): void {
  if (s.rx <= 0 || s.ry <= 0) return;
  g.save();
  g.globalAlpha *= s.opacity ?? 1;
  g.translate(s.cx, s.cy);
  g.scale(s.rx, s.ry);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [o, t, a] of GLOW_STOPS[s.glow]) grad.addColorStop(o, withAlpha(color(t), a));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function paintPath(g: CanvasRenderingContext2D, s: PathShape, color: Colors, cache: boolean): void {
  const p = pathOf(s.d, cache);
  const base = g.globalAlpha;
  const alpha = base * (s.opacity ?? 1);
  if (s.fill !== undefined) {
    g.globalAlpha = alpha;
    if (s.fade) {
      const c = color(s.fill);
      const grad = g.createLinearGradient(0, s.fade.y0, 0, s.fade.y1);
      for (const [o, a] of FADE_STOPS) grad.addColorStop(o, withAlpha(c, a));
      g.fillStyle = grad;
    } else {
      g.fillStyle = color(s.fill);
    }
    g.fill(p);
  }
  if (s.stroke !== undefined) {
    g.globalAlpha = alpha * (s.strokeOpacity ?? 1);
    g.strokeStyle = color(s.stroke);
    g.lineWidth = s.width ?? 1;
    g.lineCap = s.round ? 'round' : 'butt';
    g.lineJoin = s.round ? 'round' : 'miter';
    g.miterLimit = 4;
    g.setLineDash(s.dash ?? []);
    g.stroke(p);
    if (s.dash) g.setLineDash([]);
  }
  g.globalAlpha = base;
}

/** Paints shapes in order. Shapes built anew each frame pass `cache` false, so they don't crowd out the rest. */
export function paint(g: CanvasRenderingContext2D, shapes: readonly Shape[], color: Colors, cache = true): void {
  for (const s of shapes) {
    if (isGlow(s)) paintGlow(g, s, color);
    else paintPath(g, s, color, cache);
  }
}

/** The shapes that stand still: everything the scene does not move. */
export const still = (shapes: readonly Shape[]): Shape[] => shapes.filter((s) => !s.motion);

/**
 * Draws the still shapes into a canvas `scale` times the frame's size (scale = on-screen zoom ×
 * devicePixelRatio), softened by `blur` frame pixels. The canvas is the caller's: it is resized
 * and cleared.
 */
export function bake(canvas: HTMLCanvasElement, shapes: readonly Shape[], frame: Frame, scale: number, color: Colors, blur = 0): void {
  canvas.width = Math.max(1, Math.round(frame.w * scale));
  canvas.height = Math.max(1, Math.round(frame.h * scale));
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, frame.w, frame.h);
  if (blur > 0 && typeof g.filter !== 'string') {
    // No canvas filter (Safari before 18): draw small, then scale up smoothly, for a like softness.
    const small = document.createElement('canvas');
    const f = 1 / (1 + blur);
    small.width = Math.max(1, Math.round(canvas.width * f));
    small.height = Math.max(1, Math.round(canvas.height * f));
    const sg = small.getContext('2d');
    if (!sg) return;
    sg.setTransform(scale * f, 0, 0, scale * f, 0, 0);
    paint(sg, still(shapes), color);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, canvas.width, canvas.height);
    small.width = small.height = 0;
    return;
  }
  // A planned island is drawn soft: the blur is baked here once, never a live filter on screen.
  if (blur > 0) g.filter = `blur(${(blur * scale).toFixed(2)}px)`;
  paint(g, still(shapes), color);
  g.filter = 'none';
}
