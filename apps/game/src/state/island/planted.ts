// What the player has planted on an island (island home plan, slice 4): spot id → look id. Saved
// progress and garden codes are untrusted, so a saved planting is read here against the island's
// own spots and looks before anything draws it or charges for it.

import type { Band, Spot } from './catalog.ts';
import type { Home, Plantings } from './homes.ts';
import type { Island, Look, Planted } from './types.ts';

/** Own property only: a key like "__proto__" must never read through to Object.prototype. */
const own = (o: Record<string, unknown>, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);

/** A spot's chapter has opened: it may be planted (the economy model unlocks a spot as its chapter starts). */
export type SpotOpen = (spot: Spot) => boolean;

/**
 * Spot chapter k opens once the area's first k − 1 chapters are finished (every garden solved),
 * as chapter k starts: the economy model's `chapterStartAt`. `chapters` are the area's chapters'
 * level ids, in order.
 */
export function openByChapters(chapters: readonly (readonly string[])[], solved: ReadonlySet<string>): SpotOpen {
  let done = 0;
  while (done < chapters.length && chapters[done]!.every((id) => solved.has(id))) done++;
  return (spot) => spot.chapter <= done + 1;
}

/** A look puts something on the island (the kit has drawn it): one that draws nothing is never sold. */
export const draws = (look: Look): boolean =>
  (look.tiles?.length ?? 0) + (look.stairs?.length ?? 0) + (look.faces?.length ?? 0) + (look.props?.length ?? 0) > 0
  || look.lanterns !== undefined || look.waterfall !== undefined;

/**
 * A saved planting, `{ spotId: lookId }`. A spot the island doesn't have or the catalog doesn't
 * price, a look the spot doesn't offer (or that draws nothing), or one built on a spot that isn't
 * planted (the waterfall on the pool) is dropped with a problem noted; anything that isn't such an
 * object plants nothing. The result follows the island's own spot order. Whether a spot's chapter
 * has opened gates buying it (`openSpots`), never keeping it: a planting was paid for, and a
 * change to a chapter's gardens must not take it away.
 */
export function parsePlanted(v: unknown, island: Island, catalog: readonly Spot[], problems: string[], label = 'planted'): Map<string, string> {
  const out = new Map<string, string>();
  if (v === undefined) return out;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    problems.push(`${label} is not an object`);
    return out;
  }
  const raw = v as Record<string, unknown>;
  const known = new Set(island.spots.map((s) => s.id));
  const unknown = Object.keys(raw).filter((k) => !known.has(k)).length;
  if (unknown > 0) problems.push(`${label}: dropped ${unknown} unknown spots`);
  const priced = new Map(catalog.map((s) => [s.id, s]));
  for (const spot of island.spots) {
    const look = own(raw, spot.id);
    if (look === undefined) continue;
    const entry = priced.get(spot.id);
    if (typeof look !== 'string' || !spot.looks.some((l) => l.id === look && draws(l))) problems.push(`${label}.${spot.id}: not one of its looks; dropped`);
    else if (!entry) problems.push(`${label}.${spot.id}: not in the catalog; dropped`);
    else out.set(spot.id, look);
  }
  // A spot built on another needs it planted (repeat: dropping one may strand another).
  for (let changed = true; changed;) {
    changed = false;
    for (const id of [...out.keys()]) {
      const needs = priced.get(id)?.requires ?? [];
      if (needs.some((r) => !out.has(r))) {
        out.delete(id);
        problems.push(`${label}.${id}: built on a spot that isn't planted; dropped`);
        changed = true;
      }
    }
  }
  return out;
}

/** A planting as the save writes it (island spot order, only real entries). */
export function serializePlanted(planted: Planted, island: Island): Record<string, string> {
  const o: Record<string, string> = {};
  for (const spot of island.spots) {
    const look = planted.get(spot.id);
    if (look !== undefined) o[spot.id] = look;
  }
  return o;
}

/**
 * The spots open for planting now: not planted yet, chapter open, every spot it is built on
 * planted, and a look the island can draw. Cheapest first.
 */
export function openSpots(planted: Planted, island: Island, catalog: readonly Spot[], open: SpotOpen): Spot[] {
  const drawn = new Set(island.spots.filter((s) => s.looks.some(draws)).map((s) => s.id));
  return catalog
    .filter((s) => drawn.has(s.id) && !planted.has(s.id) && open(s) && (s.requires ?? []).every((r) => planted.has(r)))
    .sort((a, b) => a.price - b.price);
}

/** Restoring the island comes before growing it, and growing before its wonders (world-economy.md, the bands). */
const BAND_ORDER: Record<Band, number> = { restore: 0, grow: 1, wonder: 2 };

/**
 * The one open spot that glows by default (B3): the cheapest the coins cover, a restore spot
 * before any other. The rest wait behind the Plant button, so the island isn't swamped in rings.
 */
export function suggestedSpot(open: readonly Spot[], coins: number): Spot | undefined {
  return [...open].sort((a, b) => BAND_ORDER[a.band] - BAND_ORDER[b.band] || a.price - b.price).find((s) => s.price <= coins);
}

/**
 * A saved planting for every island, `{ islandId: { spotId: lookId } }`, each island's read by
 * `parsePlanted` against its own spots and catalog. A save from before the Orchard (C2) kept only
 * the Rose Bed's, flat (`{ spotId: lookId }`): a map with no island object in it (no value is a
 * plain object) is one, and migrates to the home planting began on (`Home.first`), its bad entries
 * dropped one by one. An island id this build doesn't plant is dropped; anything that isn't an object plants
 * nothing. Only islands with something planted are kept.
 */
export function parsePlantings(v: unknown, homes: readonly Home[], problems: string[]): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    problems.push('planted is not an object');
    return out;
  }
  const raw = v as Record<string, unknown>;
  const flat = !Object.values(raw).some((x) => typeof x === 'object' && x !== null && !Array.isArray(x));
  const entries: [Home, unknown, string][] = [];
  if (flat) {
    const first = homes.find((h) => h.first);
    if (first) entries.push([first, raw, 'planted']);
  } else {
    const unknown = Object.keys(raw).filter((k) => !homes.some((h) => h.island.id === k)).length;
    if (unknown > 0) problems.push(`planted: dropped ${unknown} unknown islands`);
    for (const home of homes) entries.push([home, own(raw, home.island.id), `planted.${home.island.id}`]);
  }
  for (const [home, w, label] of entries) {
    if (w === undefined) continue;
    const planted = parsePlanted(w, home.island, home.catalog, problems, label);
    if (planted.size > 0) out.set(home.island.id, planted);
  }
  return out;
}

/** Every island's planting as the save writes it: homes in chain order, islands with nothing planted left out. */
export function serializePlantings(plantings: Plantings, homes: readonly Home[]): Record<string, Record<string, string>> {
  const o: Record<string, Record<string, string>> = {};
  for (const home of homes) {
    const planted = plantings.get(home.island.id);
    if (planted && planted.size > 0) o[home.island.id] = serializePlanted(planted, home.island);
  }
  return o;
}
