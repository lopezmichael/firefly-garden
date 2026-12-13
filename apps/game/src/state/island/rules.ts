import { tileKey } from './types.ts';
import type { Face, Island, Prop, PropKind, ResolvedIsland, Tile } from './types.ts';

/**
 * The placement rules (docs/design/garden-worlds.md section 8) as checks over an island's data.
 * Rules 1 to 3, 5, 7 to 11 and 13 are checked here; rules 4 and 6 (beds and pools join, walls drop to
 * their full height) are how the renderer draws, and its own test checks them. Rule 12 (look at
 * new pieces in clusters) stays a job for people. Each problem is one readable line.
 */

/** Heights scale with the tile: the rules are written for a 40 px tile. */
const DOOR_WALL = 13;
const FEATURE_WALL = 10;
const SLAB = 16;
/** The thinnest an overhang's slab may be. */
const OVERHANG_SLAB = 6;
/** How much lower on screen the tile directly in front stands, and how wide a piece must be to hide another. */
const TILE_DROP = 20;
const WIDE = 0.3;

/**
 * How much of its tile a piece's base covers (a radius, in tiles, around where it stands) and how
 * tall it stands (px). The base must stay on its tile (rule 7); the height decides what a piece in
 * front can hide (rule 8). These match the shapes in `view/island/props.ts`.
 */
/** A chapter stone's lantern: thin, and about 51 px to its roof's peak (`LANTERN` in view/island/props.ts). */
export const STONE_TALL = 51;

export const PROP_SIZE: Readonly<Record<PropKind, { readonly base: number; readonly tall: number }>> = {
  cottage: { base: 0.69, tall: 62 },
  'cone-tree': { base: 0.32, tall: 40 },
  'round-tree': { base: 0.39, tall: 42 },
  'fruit-tree': { base: 0.39, tall: 42 },
  topiary: { base: 0.32, tall: 40 },
  'rose-dome': { base: 0.37, tall: 14 },
  'bloom-dome': { base: 0.37, tall: 14 },
  seedlings: { base: 0.2, tall: 10 },
  lamp: { base: 0.18, tall: 33 },
  gate: { base: 0.3, tall: 42 },
  bench: { base: 0.46, tall: 20 },
  'frog-pad': { base: 0.22, tall: 8 },
  lily: { base: 0.16, tall: 2 },
  snail: { base: 0.25, tall: 8 },
  hedge: { base: 0.4, tall: 24 },
  'herb-pots': { base: 0.36, tall: 18 },
  'sunflower-pots': { base: 0.36, tall: 34 },
  'landing-planks': { base: 0.3, tall: 22 },
  'landing-stone': { base: 0.3, tall: 22 },
  'swing-tree': { base: 0.75, tall: 82 },
  'pear-tree': { base: 0.39, tall: 42 },
  'plum-tree': { base: 0.39, tall: 42 },
  well: { base: 0.3, tall: 38 },
  windmill: { base: 0.32, tall: 74 },
  'cider-press': { base: 0.4, tall: 38 },
  hives: { base: 0.4, tall: 24 },
  scarecrow: { base: 0.25, tall: 45 },
  cart: { base: 0.42, tall: 22 },
  arbor: { base: 0.42, tall: 44 },
  picnic: { base: 0.34, tall: 15 },
  fence: { base: 0.48, tall: 15 },
  hedgehog: { base: 0.25, tall: 10 },
};

/** A piece's size at its scale. */
const size = (p: Prop) => ({ base: PROP_SIZE[p.kind].base * (p.scale ?? 1), tall: PROP_SIZE[p.kind].tall * (p.scale ?? 1) });

/** A bed's kerb and a pool's rim, in tiles: what lives inside stays within it (rule 9). */
const RIM = 0.12;

/** Pieces that live in something: water for the pond's friends, a bed's soil for its plants (rule 9). */
const HOLDER: Partial<Record<PropKind, Tile['kind']>> = {
  'frog-pad': 'pool', lily: 'pool', 'rose-dome': 'planter', 'bloom-dome': 'planter', seedlings: 'planter',
};

/** The hero spans the 2 x 2 terrace it stands on (rule 7's exception). */
const SPANS: Partial<Record<PropKind, number>> = { cottage: 2, 'swing-tree': 2 };

const front = (f: Face) => (f.side === 'L' ? { i: f.i, j: f.j + 1 } : { i: f.i + 1, j: f.j });

/** Every way an island breaks the rules, as it would be drawn with these looks planted. */
export function checkIsland(r: ResolvedIsland): string[] {
  const out: string[] = [];
  const at = (i: number, j: number) => r.tiles.get(tileKey(i, j));
  const stairAt = new Set(r.stairs.map((s) => tileKey(s.i, s.j)));
  // The ground in front of a wall: a tile's top, or the void (also under an overhang).
  const floor = (i: number, j: number) => { const t = at(i, j); return t && t.under === undefined ? t.e : -SLAB; };

  // Rules 1 to 3: wall features.
  const doors = new Set<string>();
  const sorted = [...r.faces].sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - b.i || a.side.localeCompare(b.side));
  for (const f of sorted) {
    const name = `${f.kind} at (${f.i}, ${f.j}) ${f.side}`;
    const t = at(f.i, f.j);
    const fr = front(f);
    const ft = at(fr.i, fr.j);
    if (!t) { out.push(`${name}: no tile`); continue; }
    // An overhang's own wall is only its slab: it stops at the underside, or at the top in front.
    const wall = t.e - (t.under === undefined ? floor(fr.i, fr.j) : Math.max(t.under, floor(fr.i, fr.j)));
    if (f.kind !== 'door') {
      if (wall < FEATURE_WALL) out.push(`${name}: the wall is ${wall} px, under ${FEATURE_WALL}`);
      continue;
    }
    if (!ft || ft.under !== undefined) out.push(`${name}: opens onto the void`);
    else if (stairAt.has(tileKey(fr.i, fr.j))) out.push(`${name}: opens onto stairs`);
    else if (ft.kind !== 'grass' && ft.kind !== 'path') out.push(`${name}: opens onto a ${ft.kind}`);
    if (wall < DOOR_WALL) out.push(`${name}: the wall is ${wall} px, under ${DOOR_WALL}`);
    const beside = f.side === 'L'
      // The same wall's neighbours, the outside corner, and the inside corner (both open onto one tile).
      ? [`${f.i + 1},${f.j},L`, `${f.i - 1},${f.j},L`, `${f.i},${f.j},R`, `${f.i - 1},${f.j + 1},R`]
      : [`${f.i},${f.j + 1},R`, `${f.i},${f.j - 1},R`, `${f.i},${f.j},L`, `${f.i + 1},${f.j - 1},L`];
    if (beside.some((b) => doors.has(b))) out.push(`${name}: next to another door`);
    doors.add(`${f.i},${f.j},${f.side}`);
  }

  // Rule 13: an overhang is a real slab above the ground, held by a wall at least as high as it is,
  // or by overhangs that are; stairs stand on the ground, never on one.
  const overhangs = [...r.tiles.values()].filter((t) => t.under !== undefined);
  const held = new Set<string>();
  for (let grew = true; grew;) {
    grew = false;
    for (const t of overhangs) {
      const k = tileKey(t.i, t.j);
      if (held.has(k)) continue;
      const holds = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([di, dj]) => {
        const n = at(t.i + di, t.j + dj);
        return n !== undefined && n.e >= t.e && (n.under === undefined || held.has(tileKey(n.i, n.j)));
      });
      if (holds) { held.add(k); grew = true; }
    }
  }
  for (const t of overhangs) {
    const name = `overhang at (${t.i}, ${t.j})`;
    const under = t.under!;
    if (under < 0) out.push(`${name}: hangs below the ground`);
    if (t.e - under < OVERHANG_SLAB) out.push(`${name}: the slab is ${t.e - under} px, under ${OVERHANG_SLAB}`);
    if (!held.has(tileKey(t.i, t.j))) out.push(`${name}: nothing holds it up`);
    if (stairAt.has(tileKey(t.i, t.j))) out.push(`${name}: has stairs on it`);
  }

  // Rule 5: water leaves only over a pool's open lip, down a real drop.
  for (const w of r.waterfalls) {
    if (!(w.drop > 0) || !(w.i1 > w.i0)) out.push(`waterfall at (${w.i0}, ${w.j}): no width or no drop`);
    for (let i = Math.floor(w.i0); i < Math.ceil(w.i1); i++) {
      const t = at(i, w.j);
      if (!t || t.kind !== 'pool' || t.spill !== 'L') out.push(`waterfall at (${i}, ${w.j}): not from a pool open on its L side`);
      else if (floor(i, w.j + 1) >= t.e) out.push(`waterfall at (${i}, ${w.j}): no drop in front of the lip`);
      else if (w.e !== t.e) out.push(`waterfall at (${i}, ${w.j}): leaves at ${w.e}, the pool is at ${t.e}`);
    }
  }

  // Rules 7 to 10: props.
  const props = r.props;
  for (const p of props) {
    const name = `${p.kind} at (${p.i}, ${p.j})`;
    const t = at(p.i, p.j);
    if (!t) { out.push(`${name}: over the void`); continue; }
    const span = SPANS[p.kind] ?? 1;
    if (!spanInside(p, span, size(p).base)) out.push(span === 1 ? `${name}: its base leaves its tile` : `${name}: its base leaves its ${span} x ${span} terrace`);
    for (let a = 0; a < span; a++) {
      for (let b = 0; b < span; b++) {
        const q = at(p.i - a, p.j - b);
        if (!q || q.e !== t.e) out.push(`${name}: its ${span} x ${span} terrace is not level`);
      }
    }
    const holder = HOLDER[p.kind];
    if (holder && t.kind !== holder) out.push(`${name}: stands on ${t.kind}, not in a ${holder}`);
    if (holder && !insideRim(p, size(p).base)) out.push(`${name}: crosses its ${holder}'s rim`);
    if (!holder && (t.kind === 'pool' || t.kind === 'planter')) out.push(`${name}: stands in a ${t.kind}`);
    if (stairAt.has(tileKey(p.i, p.j))) out.push(`${name}: stands on stairs`);
  }
  for (const s of r.island.stones) {
    const t = at(s.i, s.j);
    if (!t) out.push(`chapter stone at (${s.i}, ${s.j}): over the void`);
    else if (t.kind !== 'grass') out.push(`chapter stone at (${s.i}, ${s.j}): stands on ${t.kind}`);
    if (props.some((p) => p.i === s.i && p.j === s.j)) out.push(`chapter stone at (${s.i}, ${s.j}): shares its tile with a piece`);
  }
  // Rule 8: the tile directly in front (i + 1, j + 1) stands a whole tile (20 px) lower on screen. A
  // wide piece there hides the one behind when it covers more than half of it; a thin one (a lamp
  // post) never does.
  const standing: { i: number; j: number; e: number; tall: number; wide: boolean; name: string }[] = [
    ...props.map((p) => ({ i: p.i, j: p.j, e: at(p.i, p.j)?.e ?? 0, tall: size(p).tall, wide: size(p).base >= WIDE, name: `${p.kind} at (${p.i}, ${p.j})` })),
    ...r.island.stones.map((s) => ({ i: s.i, j: s.j, e: at(s.i, s.j)?.e ?? 0, tall: STONE_TALL, wide: false, name: `chapter stone at (${s.i}, ${s.j})` })),
  ];
  for (const back of standing) {
    for (const fore of standing) {
      if (fore.i !== back.i + 1 || fore.j !== back.j + 1 || !fore.wide) continue;
      if (fore.tall + fore.e - back.e - TILE_DROP > back.tall / 2) out.push(`${back.name}: hidden behind ${fore.name}`);
    }
  }
  for (const l of r.lanterns) {
    for (const end of [l.from, l.to]) {
      if (!props.some((p) => p.i === end.i && p.j === end.j && (p.kind.endsWith('tree') || p.kind === 'topiary'))) {
        out.push(`lantern string: no tree at (${end.i}, ${end.j}) to tie it to`);
      }
    }
  }

  // Rule 11: stairs and gates have a path into them (so neither stands without one), and the path is one piece.
  const pathy = (i: number, j: number) => at(i, j)?.kind === 'path' || stairAt.has(tileKey(i, j));
  {
    for (const s of r.stairs) {
      const ends = s.axis === 'i' ? [[s.i - 1, s.j], [s.i + 1, s.j]] : [[s.i, s.j - 1], [s.i, s.j + 1]];
      for (const [a, b] of ends) if (!pathy(a!, b!)) out.push(`stairs at (${s.i}, ${s.j}): no path at (${a}, ${b})`);
    }
    for (const p of props.filter((q) => q.kind === 'gate')) if (!pathy(p.i, p.j)) out.push(`gate at (${p.i}, ${p.j}): not on the path`);
    const cells = [...r.tiles.values()].filter((t) => pathy(t.i, t.j));
    const seen = new Set<string>();
    const todo = cells.slice(0, 1);
    while (todo.length > 0) {
      const c = todo.pop()!;
      const k = tileKey(c.i, c.j);
      if (seen.has(k)) continue;
      seen.add(k);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = at(c.i + di, c.j + dj);
        if (n && pathy(n.i, n.j)) todo.push(n);
      }
    }
    if (seen.size !== cells.length) out.push(`the path is in ${cells.length - seen.size + 1}+ pieces`);
  }
  return out;
}

/** A piece in a bed or pool stays inside the rim. */
function insideRim(p: Prop, base: number): boolean {
  const u = p.u ?? 0.5, v = p.v ?? 0.5;
  return u - base >= RIM && u + base <= 1 - RIM && v - base >= RIM && v + base <= 1 - RIM;
}

/** A spanning piece's base stays on the span x span tiles ending at its own tile. */
function spanInside(p: Prop, span: number, base: number): boolean {
  const u = p.i + (p.u ?? 0.5), v = p.j + (p.v ?? 0.5);
  const lo = (n: number) => n - (span - 1);
  return u - base >= lo(p.i) && u + base <= p.i + 1 && v - base >= lo(p.j) && v + base <= p.j + 1;
}

/**
 * Problems with the island's own layout: spots whose tile (`at`, where the button sits) or pieces
 * overlap another spot's or the island's fixed pieces.
 */
export function checkLayout(island: Island): string[] {
  const out: string[] = [];
  const owner = new Map<string, string>();
  const claim = (i: number, j: number, who: string) => {
    const k = tileKey(i, j);
    const had = owner.get(k);
    if (had && had !== who) out.push(`(${i}, ${j}) is used by both ${had} and ${who}`);
    owner.set(k, who);
  };
  for (const p of island.props) {
    const span = SPANS[p.kind] ?? 1;
    for (let a = 0; a < span; a++) for (let b = 0; b < span; b++) claim(p.i - a, p.j - b, `the fixed ${p.kind}`);
  }
  for (const s of island.stones) claim(s.i, s.j, 'a chapter stone');
  const ids = new Set<string>();
  for (const spot of island.spots) {
    if (ids.has(spot.id)) out.push(`spot ${spot.id} is listed twice`);
    ids.add(spot.id);
    if (spot.looks.length === 0) out.push(`spot ${spot.id} has no looks`);
    const lookIds = new Set(spot.looks.map((l) => l.id));
    if (lookIds.size !== spot.looks.length) out.push(`spot ${spot.id} repeats a look id`);
    if (!island.tiles.some((t) => t.i === spot.at.i && t.j === spot.at.j)) out.push(`spot ${spot.id} sits over the void`);
    // Its button and glow sit on its own tile: no other spot's, no fixed piece's.
    claim(spot.at.i, spot.at.j, `spot ${spot.id}`);
    // Props from different spots never share a tile (tiles may be reshaped by several: the waterfall
    // opens the pool's lip).
    const mine = new Set(spot.looks.flatMap((l) => (l.props ?? []).map((p) => tileKey(p.i, p.j))));
    for (const k of mine) {
      const [i, j] = k.split(',').map(Number);
      claim(i!, j!, `spot ${spot.id}`);
    }
  }
  return out;
}
