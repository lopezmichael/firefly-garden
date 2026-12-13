/**
 * Islands as data (docs/design/garden-worlds.md, sections 3 to 5 and 9). An island is a grid of
 * tiles with heights and kinds, the features in its walls, its stairs, the pieces that are always
 * there (the hero, the signature trees, the chapter stones), and the spots a player plants, each
 * with the looks that fit it. Pure: the renderer (`view/island/`) draws a resolved island, and the
 * placement rules (`rules.ts`) check one.
 *
 * Coordinates are tile coordinates (i, j): i runs down to the right, j down to the left. Heights
 * (`e`, `z`) are in design pixels at 1x on a 40 px tile, ground at 0, terraces in steps of 14.
 */

export type TileKind = 'grass' | 'path' | 'pool' | 'planter';
export type Side = 'L' | 'R';

export interface Tile {
  readonly i: number;
  readonly j: number;
  /** The top's height. */
  readonly e: number;
  readonly kind: TileKind;
  /** A pool whose rim opens on this side, for a waterfall. */
  readonly spill?: Side;
  /**
   * An overhang: the tile is a slab from `under` up to `e` with open air beneath it (a ledge, a
   * shelf fungus, an arch's span). It stands on no plinth, and its neighbours' walls run down past it.
   */
  readonly under?: number;
}

export type FaceKind = 'door' | 'window' | 'arch';

/** A feature in the wall below a tile's left (L, the j + 1 edge) or right (R, the i + 1 edge) side. */
export interface Face {
  readonly i: number;
  readonly j: number;
  readonly side: Side;
  readonly kind: FaceKind;
}

/** A stair filling one tile, climbing from z0 to z1 along i or j. */
export interface Stair {
  readonly i: number;
  readonly j: number;
  readonly axis: 'i' | 'j';
  readonly z0: number;
  readonly z1: number;
}

export type PropKind =
  | 'cottage' | 'cone-tree' | 'round-tree' | 'fruit-tree' | 'topiary'
  | 'rose-dome' | 'bloom-dome' | 'seedlings'
  | 'lamp' | 'gate' | 'bench' | 'frog-pad' | 'lily' | 'snail' | 'hedge' | 'stone'
  | 'herb-pots' | 'sunflower-pots' | 'landing-planks' | 'landing-stone'
  // The Orchard (art/orchard/, approved 2026-12-11).
  | 'swing-tree' | 'pear-tree' | 'plum-tree' | 'well' | 'windmill' | 'cider-press' | 'hives'
  | 'scarecrow' | 'cart' | 'arbor' | 'picnic' | 'fence' | 'hedgehog';

/** A piece standing on a tile. It draws after its tile, keyed i + j + 1 + sub. */
export interface Prop {
  readonly kind: PropKind;
  readonly i: number;
  readonly j: number;
  readonly sub: number;
  /** Where on the tile it stands, 0 to 1 along i and j (default the centre). */
  readonly u?: number;
  readonly v?: number;
  readonly scale?: number;
  /** Turned a quarter: a landing whose bridge leaves along i instead of j. */
  readonly turn?: true;
  /** Which of a tree's canopies and fruit hangings to draw (`Kit.sphereTree`), so a row isn't all one tree. None: the plain round tree. */
  readonly variant?: number;
}

/** The string of lanterns (or the bunting) slung between two trees. */
export interface LanternString {
  readonly from: { readonly i: number; readonly j: number };
  readonly to: { readonly i: number; readonly j: number };
  /** How far above the tiles' tops the string is tied. */
  readonly lift: number;
  /** Its place in the draw order, on the props' scale (i + j + 1 + sub): after what it hangs in front of. */
  readonly order: number;
  /** Paper lanterns (the default), or the Orchard's harvest bunting. */
  readonly kind?: 'bunting';
}

/** Water leaving a pool over its outer lip (rule 5): from i0 to i1 along the pool's j + 1 edge. */
export interface Waterfall {
  readonly i0: number;
  readonly i1: number;
  readonly j: number;
  readonly e: number;
  readonly drop: number;
}

/** One look a spot can take: the tiles it changes, the pieces it adds. */
export interface Look {
  readonly id: string;
  readonly name: string;
  readonly tiles?: readonly Tile[];
  readonly stairs?: readonly Stair[];
  readonly faces?: readonly Face[];
  readonly props?: readonly Prop[];
  readonly lanterns?: LanternString;
  readonly waterfall?: Waterfall;
}

export interface SpotDef {
  /** The catalog's spot id. */
  readonly id: string;
  /** The tile the spot's glow and its button sit on. */
  readonly at: { readonly i: number; readonly j: number };
  /** How many tiles the spot covers along each axis (a bed is 2). */
  readonly size: number;
  readonly looks: readonly Look[];
}

/** A chapter stone (one per chapter): lights when its chapter is finished. */
export interface StoneDef {
  readonly i: number;
  readonly j: number;
}

export interface Island {
  readonly id: string;
  /** The levels' area this island belongs to (`manifest.json` chapters' `area`). */
  readonly area: string;
  readonly world: 'rose' | 'orchard' | 'glade';
  readonly tiles: readonly Tile[];
  readonly faces: readonly Face[];
  readonly stairs: readonly Stair[];
  /** Pieces that are always there: the hero, the signature pieces. */
  readonly props: readonly Prop[];
  readonly stones: readonly StoneDef[];
  readonly spots: readonly SpotDef[];
  /** Its friend, at a burrow door: moves in once every garden of the island's area glows. */
  readonly friend?: Prop;
  /** Where Pip hovers while the island is shown, by its hero: a point in tile space (i, j) and height z. */
  readonly pip: { readonly i: number; readonly j: number; readonly z: number };
}

/** Which look each planted spot has (spot id → look id). */
export type Planted = ReadonlyMap<string, string>;

/** An island with its planted looks applied: what the renderer draws and the rules check. */
export interface ResolvedIsland {
  readonly island: Island;
  readonly tiles: ReadonlyMap<string, Tile>;
  readonly faces: readonly Face[];
  readonly stairs: readonly Stair[];
  readonly props: readonly Prop[];
  readonly lanterns: readonly LanternString[];
  readonly waterfalls: readonly Waterfall[];
}

export const tileKey = (i: number, j: number): string => `${i},${j}`;

/**
 * Applies the planted looks to an island. A spot or look the island doesn't know is skipped (saves
 * are validated before this, but drawing never trusts them).
 */
export function resolveIsland(island: Island, planted: Planted, friendHome = false): ResolvedIsland {
  const tiles = new Map(island.tiles.map((t) => [tileKey(t.i, t.j), t]));
  const faces = [...island.faces];
  const stairs = [...island.stairs];
  const props = [...island.props, ...(friendHome && island.friend ? [island.friend] : [])];
  const lanterns: LanternString[] = [];
  const waterfalls: Waterfall[] = [];
  for (const spot of island.spots) {
    const id = planted.get(spot.id);
    const look = id === undefined ? undefined : spot.looks.find((l) => l.id === id);
    if (!look) continue;
    for (const t of look.tiles ?? []) tiles.set(tileKey(t.i, t.j), t);
    faces.push(...(look.faces ?? []));
    stairs.push(...(look.stairs ?? []));
    props.push(...(look.props ?? []));
    if (look.lanterns) lanterns.push(look.lanterns);
    if (look.waterfall) waterfalls.push(look.waterfall);
  }
  return { island, tiles, faces, stairs, props, lanterns, waterfalls };
}

/** Every spot planted with its first look: the island as the boards show it finished. */
export function fullyPlanted(island: Island): Planted {
  return new Map(island.spots.map((s) => [s.id, s.looks[0]!.id]));
}
