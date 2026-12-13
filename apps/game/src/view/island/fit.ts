/**
 * Where the island sits on screen, and where its living parts go. Pure: the screen measures the
 * space its chrome leaves, and these place the island in it.
 */

import type { Island, Tile } from '../../state/island/types.ts';
import { project } from './geo.ts';
import { islandReach } from './island.ts';
import type { Frame } from './island.ts';

export type StoneState = 'lit' | 'current' | 'dark';

/** Where the frame sits on screen: its top left in CSS pixels and its zoom. */
export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly k: number;
  /** The screen's size in CSS pixels. */
  readonly w: number;
  readonly h: number;
  /** The top of the space the island has (below the title card): the moon hangs just under it. */
  readonly skyTop?: number;
  /** The right edge of that space: the moon hangs inside it, clear of a side panel. */
  readonly skyRight?: number;
  /** Whether the content fits its space whole; false only when the space is smaller than MIN_ZOOM allows. */
  readonly fits?: boolean;
}

/** The smallest and largest zoom: below MIN_ZOOM the stones get too small to tap. */
export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 1.7;

/** The part of the frame the island fills (frame pixels, relative to its origin): the waterfall's tail may fall outside. */
export const CONTENT = { left: -160, right: 160, top: -90, bottom: 220 } as const;
/** Room under a bigger island's front corner, as the Rose Bed's `CONTENT` has below its own. */
const CONTENT_FOOT = 40;

export type Content = { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };

/** An island's content: `CONTENT` (the Rose Bed's), widened and deepened for an island that reaches further. */
export function islandContent(island: Island): Content {
  const { half, depth } = islandReach(island);
  return { left: Math.min(CONTENT.left, -half), right: Math.max(CONTENT.right, half), top: CONTENT.top, bottom: Math.max(CONTENT.bottom, depth + CONTENT_FOOT) };
}

/**
 * The wide layout's content (round 3: the chain on the left): the island, and the near half of a
 * neighbour up the chain whose middle sits at `next` (frame pixels from the island's origin), so
 * the chain reads at a glance beside the panel.
 */
export function chainContent(next: { readonly x: number; readonly y: number } | null, own: Content = CONTENT): Content {
  if (!next) return own;
  return {
    left: Math.min(own.left, next.x - 30), right: Math.max(own.right, next.x + 30),
    top: Math.min(own.top, next.y - 100), bottom: own.bottom,
  };
}

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The island's zoom and position so `content` (by default the island alone) fills `area` (centred), within sensible zooms. */
export function placeIsland(frame: Frame, area: Area, screen: { readonly w: number; readonly h: number }, content: Content = CONTENT): Placement {
  const cw = content.right - content.left, ch = content.bottom - content.top;
  const want = Math.min(MAX_ZOOM, area.w / cw, area.h / ch);
  const k = Math.max(MIN_ZOOM, want);
  const cx = area.x + area.w / 2, cy = area.y + area.h / 2;
  // The content's centre, in frame pixels.
  const fx = frame.ox + (content.left + content.right) / 2, fy = frame.oy + (content.top + content.bottom) / 2;
  return { x: cx - fx * k, y: cy - fy * k, k, w: screen.w, h: screen.h, skyTop: area.y, skyRight: area.x + area.w, fits: want >= MIN_ZOOM };
}

/** A frame point on screen. */
export const toScreen = (at: Placement, x: number, y: number): { x: number; y: number } => ({ x: at.x + x * at.k, y: at.y + y * at.k });

/** How many fireflies drift over an island at most (frame time on slow phones). */
export const MAX_FIREFLIES = 20;

/**
 * Where an island's fireflies drift: one per glowing garden, up to MAX_FIREFLIES, each over a
 * tile of its own, at a height of its own. The same every launch, so they don't jump about.
 */
export function fireflyAnchors(island: Island, frame: Frame, count: number): { x: number; y: number }[] {
  const tiles = [...island.tiles].sort((a, b) => hash(a) - hash(b));
  const n = Math.max(0, Math.min(MAX_FIREFLIES, count, tiles.length));
  return tiles.slice(0, n).map((t, k) => {
    const [x, y] = project(frame, t.i + 0.5, t.j + 0.5, t.e + 30 + ((k * 37) % 46));
    return { x, y };
  });
}

/** A stable shuffle key for a tile. */
function hash(t: Tile): number {
  let h = (t.i * 73856093) ^ (t.j * 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
