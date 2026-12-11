/**
 * The island home's living picture (docs/design/garden-worlds.md section 7): a 2D canvas over the
 * whole screen with the night sky's stars and moon, the island baked once per size, and on top
 * the few things that move: chimney smoke, falling water, swaying lanterns, the frog, one firefly
 * per glowing garden, Pip waving at the cottage, and the chapter stones' lights. Frames are drawn
 * only while something moves and the page is visible; under reduced motion it draws one still
 * frame (`frames` lets tests check).
 */

import { bake, paint, readColors } from './bake.ts';
import type { Colors } from './bake.ts';
import type { Frame } from './island.ts';
import { circleD, crescentD, ellipseD, isGlow } from './paint.ts';
import type { Motive, Shape } from './paint.ts';
import type { Placement, StoneState } from './fit.ts';

export type { Placement, StoneState };

export interface SceneState {
  readonly frame: Frame;
  readonly shapes: readonly Shape[];
  /** The chapter stones' tops, in frame pixels. */
  readonly stones: readonly { readonly x: number; readonly y: number; readonly state: StoneState }[];
  /** Where each glowing garden's firefly drifts, in frame pixels. */
  readonly fireflies: readonly { readonly x: number; readonly y: number }[];
  /** Where Pip hovers, in frame pixels. */
  readonly pip: { readonly x: number; readonly y: number };
}

const TAU = Math.PI * 2;
/** A small seeded random, so the stars and the fireflies' paths are the same on every launch. */
function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class IslandScene {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D | null;
  private readonly baked = document.createElement('canvas');
  private readonly sky = document.createElement('canvas');
  private readonly colors: Colors;
  private state: SceneState | null = null;
  private at: Placement | null = null;
  private dpr = 1;
  private bakedFor = '';
  private motion = true;
  private visible = true;
  private raf = 0;
  private readonly t0 = performance.now();
  private drawn = 0;

  constructor(host: HTMLElement, colors: Colors = readColors()) {
    this.colors = colors;
    this.canvas.className = 'ff-island-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.g = this.canvas.getContext('2d');
    host.append(this.canvas);
  }

  /** Frames drawn so far (a still scene draws no more). */
  get frames(): number {
    return this.drawn;
  }

  set(state: SceneState): void {
    this.state = state;
    this.bakedFor = '';
    this.kick();
  }

  place(at: Placement): void {
    this.at = at;
    this.kick();
  }

  setMotion(on: boolean): void {
    this.motion = on;
    this.kick();
  }

  setVisible(on: boolean): void {
    this.visible = on;
    this.kick();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.state = null;
    this.canvas.remove();
    // Let the bitmaps go now rather than with the next collection.
    this.baked.width = this.baked.height = this.sky.width = this.sky.height = 0;
  }

  /** Draws now, and keeps drawing while anything moves. */
  private kick(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.raf = 0;
    if (!this.state || !this.at || !this.visible) return;
    this.draw((performance.now() - this.t0) / 1000);
    if (this.motion) this.raf = requestAnimationFrame(() => this.tick());
  }

  private ensureBakes(st: SceneState, at: Placement): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const key = `${at.w}x${at.h}@${at.k.toFixed(3)}x${dpr}:${at.skyTop ?? 0}`;
    if (key === this.bakedFor) return;
    this.bakedFor = key;
    this.dpr = dpr;
    this.canvas.width = Math.round(at.w * dpr);
    this.canvas.height = Math.round(at.h * dpr);
    bake(this.baked, st.shapes, st.frame, at.k * dpr, this.colors);
    this.bakeSky(at, dpr);
  }

  /** Stars, the moon and a soft haze behind the island; the gradient itself is the screen's CSS. */
  private bakeSky(at: Placement, dpr: number): void {
    const c = this.sky;
    c.width = Math.round(at.w * dpr);
    c.height = Math.round(at.h * dpr);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = rand(70);
    const shapes: Shape[] = [];
    const count = Math.round((at.w * at.h) / 4200);
    for (let i = 0; i < count; i++) {
      const x = r() * at.w, y = r() * at.h * 0.8, s = 0.5 + r() * 1.1;
      shapes.push({ d: circleD(x, y, s), fill: 'isle-mote', opacity: 0.25 + r() * 0.5 });
    }
    const mx = Math.min((at.skyRight ?? at.w) - 44, at.w * 0.84), my = (at.skyTop ?? 0) + 44;
    shapes.push(
      { glow: 'mote', cx: mx, cy: my, rx: 46, ry: 46, opacity: 0.35 },
      { d: crescentD(mx, my, 20, 9, -6, 17), fill: 'paper' },
    );
    paint(g, shapes, this.colors);
  }

  private draw(t: number): void {
    const st = this.state!, at = this.at!, g = this.g;
    if (!g) return;
    this.ensureBakes(st, at);
    this.drawn++;
    const dpr = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.sky, 0, 0);
    g.drawImage(this.baked, Math.round(at.x * dpr), Math.round(at.y * dpr));
    g.setTransform(dpr * at.k, 0, 0, dpr * at.k, dpr * at.x, dpr * at.y);
    const moving = this.motion;
    const time = moving ? t : 0;
    for (const s of st.shapes) if (s.motion) this.paintMoving(g, s, s.motion, time, moving);
    this.paintStones(g, st, time);
    this.paintFireflies(g, st, time, moving);
    this.paintPip(g, st.pip.x, st.pip.y, time, moving);
  }

  private paintMoving(g: CanvasRenderingContext2D, s: Shape, m: Motive, t: number, moving: boolean): void {
    g.save();
    switch (m.kind) {
      case 'smoke': {
        if (!moving) { g.restore(); return; }
        const p = (((t + m.delay) / 3.9) % 1 + 1) % 1;
        g.globalAlpha = p < 0.15 ? (p / 0.15) * 0.4 : (0.4 * (1 - p)) / 0.85;
        g.translate(m.x, m.y - 16 * p);
        g.scale(1 + 0.8 * p, 1 + 0.8 * p);
        g.translate(-m.x, -m.y);
        break;
      }
      case 'fall':
        g.lineDashOffset = -((t * 24) % 16);
        break;
      case 'sway': {
        const a = Math.sin((TAU * (t + m.delay)) / 3) * 0.12;
        g.translate(m.x, m.y);
        g.rotate(a);
        g.translate(-m.x, -m.y);
        break;
      }
      case 'hop': {
        const p = (t % 3.5) / 0.5;
        if (p < 1) g.translate(0, -5 * Math.sin(Math.PI * p));
        break;
      }
    }
    paint(g, [s], this.colors);
    g.restore();
  }

  private paintStones(g: CanvasRenderingContext2D, st: SceneState, t: number): void {
    const shapes: Shape[] = [];
    st.stones.forEach((s, k) => {
      if (s.state === 'lit') {
        shapes.push({ glow: 'warm', cx: s.x, cy: s.y, rx: 14, ry: 14, opacity: 0.9 });
        // A firefly circling the lit stone, as the map's orbits did.
        const a = t * 1.2 + k * 1.7;
        shapes.push({ glow: 'mote', cx: s.x + Math.cos(a) * 11, cy: s.y - 6 + Math.sin(a) * 4, rx: 6, ry: 6 }, { d: circleD(s.x + Math.cos(a) * 11, s.y - 6 + Math.sin(a) * 4, 1.4), fill: 'isle-mote' });
      } else if (s.state === 'current') {
        shapes.push({ d: ellipseD(s.x, s.y + 20, 15, 7.5), stroke: 'gold', width: 1.6, dash: [4, 3] });
        const bob = Math.sin(t * 2.2) * 2.5;
        shapes.push({ glow: 'mote', cx: s.x, cy: s.y - 12 + bob, rx: 10, ry: 10 }, { d: circleD(s.x, s.y - 12 + bob, 2.2), fill: 'isle-mote' });
      }
    });
    paint(g, shapes, this.colors, false);
  }

  private paintFireflies(g: CanvasRenderingContext2D, st: SceneState, t: number, moving: boolean): void {
    const shapes: Shape[] = [];
    st.fireflies.forEach((f, k) => {
      const r = rand(k * 977 + 13);
      const ph = r() * TAU, sp = 0.4 + r() * 0.5;
      const x = f.x + Math.sin(t * sp + ph) * 9 + Math.sin(t * sp * 0.37 + ph * 2) * 5;
      const y = f.y + Math.cos(t * sp * 0.8 + ph) * 6;
      const blink = moving ? 0.55 + 0.45 * Math.sin(t * (1.3 + r()) + ph) : 1;
      shapes.push({ glow: 'mote', cx: x, cy: y, rx: 9, ry: 9, opacity: blink }, { d: circleD(x, y, 1.9), fill: 'isle-mote', opacity: Math.min(1, blink + 0.3) });
    });
    paint(g, shapes, this.colors, false);
  }

  /** Pip in flat colour: a lantern firefly hovering by the cottage door, waving a wing. */
  private paintPip(g: CanvasRenderingContext2D, px: number, py: number, t: number, moving: boolean): void {
    const bob = moving ? Math.sin(t * 2) * 1.6 : 0;
    const x = px, y = py + bob;
    const wave = moving ? Math.sin(t * 7) * 0.5 : 0.3;
    const ink = { stroke: 'isle-ink', width: 0.8 } as const;
    const wing = (side: -1 | 1, a: number): Shape[] => {
      const m = new DOMMatrix().translateSelf(x + side * 1.5, y - 6).rotateSelf((a * 180) / Math.PI * side);
      const pt = (u: number, v: number) => { const q = m.transformPoint({ x: u * side, y: v }); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`; };
      return [{ d: `M${pt(0, 0)} C${pt(4, -6)} ${pt(10, -4)} ${pt(8, -0.5)} C${pt(6, 2)} ${pt(2, 1.5)} ${pt(0, 0.5)} Z`, fill: 'isle-light', opacity: 0.75, ...ink }];
    };
    const shapes: Shape[] = [
      { glow: 'mote', cx: x, cy: y + 2, rx: 16, ry: 16, opacity: 0.9 },
      ...wing(-1, -0.2),
      ...wing(1, -0.2 - wave),
      { d: ellipseD(x, y + 2, 4.6, 5.2), fill: 'isle-lantern-2', ...ink },
      { d: circleD(x, y - 6, 3.4), fill: 'world-rose-line', ...ink },
      { d: circleD(x - 1.2, y - 6.4, 0.7), fill: 'isle-light' },
      { d: circleD(x + 1.2, y - 6.4, 0.7), fill: 'isle-light' },
      { d: `M${(x - 1.5).toFixed(1)} ${(y - 9).toFixed(1)} q-1.5 -3 -3 -3.5 M${(x + 1.5).toFixed(1)} ${(y - 9).toFixed(1)} q1.5 -3 3 -3.5`, stroke: 'isle-ink', width: 0.7, round: true },
      { d: circleD(x - 4.6, y - 12.6, 0.9), fill: 'isle-lantern-1' },
      { d: circleD(x + 4.6, y - 12.6, 0.9), fill: 'isle-lantern-1' },
    ];
    paint(g, shapes.filter((s) => !isGlow(s) || s.rx > 0), this.colors, false);
  }
}
