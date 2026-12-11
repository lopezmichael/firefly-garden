/**
 * The island home's camera (docs/plans/2026-12-11-orchard.md, A4): a pan in frame pixels and a
 * zoom `z` on top of the fitted placement (`placeIsland`, z = 1). Pure, so it is unit-tested.
 *
 * `mid` is the screen point the current island's middle sits on before any pan or zoom (the middle
 * of the island's space). With pan p and zoom z, the frame point on `mid` is the current island's
 * middle minus p; zooming keeps a chosen screen point's frame point still.
 */

import type { Content, Placement } from './fit.ts';

/** The least zoom the whole-chain view uses, whatever the space. */
export const MIN_CHAIN_ZOOM = 0.05;

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** Where the island sits for a pan `pan` (frame pixels) and zoom `z` (1 = fitted). */
export function viewPlacement(base: Placement, pan: Pt, z: number, mid: Pt): Placement {
  const k = base.k, kz = k * z;
  // The frame point on `mid`.
  const fx = (mid.x - base.x) / k - pan.x, fy = (mid.y - base.y) / k - pan.y;
  return { ...base, k: kz, x: mid.x - fx * kz, y: mid.y - fy * kz };
}

/** The pan that, zooming from `z` to `z2`, keeps the frame point under screen point `at` where it is. */
export function zoomAbout(base: Placement, pan: Pt, z: number, mid: Pt, z2: number, at: Pt): Pt {
  const from = viewPlacement(base, pan, z, mid);
  const k = base.k, kz2 = k * z2;
  const fx = (at.x - from.x) / from.k, fy = (at.y - from.y) / from.k;
  const x2 = at.x - fx * kz2, y2 = at.y - fy * kz2;
  return { x: (mid.x - base.x) / k - (mid.x - x2) / kz2, y: (mid.y - base.y) / k - (mid.y - y2) / kz2 };
}

/** The pan moved so the view follows a screen move of (dx, dy) at zoom `z`. */
export function panBy(base: Placement, pan: Pt, z: number, dx: number, dy: number): Pt {
  const kz = base.k * z;
  return { x: pan.x + dx / kz, y: pan.y + dy / kz };
}

/**
 * The whole chain in view: the zoom (at most 1) that fits every island's content around its middle
 * (`centres`, frame pixels; `content` relative to a middle) inside `space` (screen pixels), and the
 * frame point to centre on.
 */
export function chainFit(base: Placement, space: { readonly w: number; readonly h: number }, centres: readonly Pt[], content: Content): { z: number; centre: Pt } {
  const xs = centres.map((c) => c.x), ys = centres.map((c) => c.y);
  const left = Math.min(...xs) + content.left, right = Math.max(...xs) + content.right;
  const top = Math.min(...ys) + content.top, bottom = Math.max(...ys) + content.bottom;
  // Floored, so a space with no room yet (laid out at 0 pixels) never zooms to nothing.
  const z = Math.max(MIN_CHAIN_ZOOM, Math.min(1, space.w / ((right - left) * base.k), space.h / ((bottom - top) * base.k)));
  return { z, centre: { x: (left + right) / 2, y: (top + bottom) / 2 } };
}
