// Shared by the layout sheets in art/worlds/: colours (theme.css, garden-worlds.md section 6 and mock
// palettes), the pieces the kit doesn't have, island helpers, and drawing a sheet. Reference only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkIsland, checkLayout } from '../../apps/game/src/state/island/rules.ts';
import { fullyPlanted, resolveIsland } from '../../apps/game/src/state/island/types.ts';
import type { Face, Island, Prop, SpotDef, Stair, Tile } from '../../apps/game/src/state/island/types.ts';
import { drawIsland as drawBuilt } from '../../apps/game/src/view/island/island.ts';
import type { Shape } from '../../apps/game/src/view/island/paint.ts';
import { toSvg } from '../../apps/game/src/view/island/paint.ts';
import { worldTheme } from '../../apps/game/src/view/island/theme.ts';
import { drawIsland, EXTRA } from '../orchard/draw.ts';
import { greatCap, mushroom } from '../glade/hero/heroes.ts';
import { column, crystals, fountain, geode, giantHive, greenhouse, heartSapling, boatHouse, hives, lanternTower, lighthouse, lotus, moonstone, prism, rainbow, ruinArch, shellHouse, sundial } from './pieces.ts';

type A = any;
// ---- Colours: theme.css, plus the five worlds without tokens yet, from garden-worlds.md section 6.
export const ROOT = join(import.meta.dirname, '../..');
const css = readFileSync(join(ROOT, 'apps/game/src/theme.css'), 'utf8');
export const tokens = new Map([...css.matchAll(/--ff-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1]!, m[2]!]));
const doc = readFileSync(join(ROOT, 'docs/design/garden-worlds.md'), 'utf8');
const COLUMNS = ['rose', 'orchard', 'glade', 'moon', 'lantern', 'koi', 'stone', 'greenhouse'];
const ROWS: Record<string, string> = {
  'sky top': 'sky-top', 'sky middle': 'sky-mid', 'sky horizon': 'sky-low', outline: 'line', grass: 'grass', 'grass alt': 'grass-alt',
  'moss cap (lit)': 'cap', 'moss cap (shade)': 'cap-lo', 'stone, lit face': 'side', 'stone, shaded face': 'side-lo', 'path and rim': 'path',
  'bed kerb (lit)': 'kerb', 'bed kerb (shade)': 'kerb-lo', soil: 'soil', water: 'water', 'leaf (lit)': 'leaf', 'leaf (shade)': 'leaf-lo',
  'bloom 1': 'bloom-1', 'bloom 2': 'bloom-2', 'bloom 3': 'bloom-3', 'arch shadow': 'arch',
};
for (const line of doc.split('\n')) {
  const cells = line.split('|').map((c) => c.trim()).slice(1, -1);
  const key = ROWS[cells[0] ?? ''];
  const hexes = cells.slice(1).map((c) => c.match(/#[0-9a-f]{6}/gi) ?? []);
  if (key && hexes.length === 8) COLUMNS.forEach((w, k) => { if (!tokens.has(`world-${w}-${key}`)) tokens.set(`world-${w}-${key}`, hexes[k]![0]!); });
  if (/^[1-4]$/.test(cells[0] ?? '') && hexes.length === 8) {
    COLUMNS.forEach((w, k) => {
      const [lit, lo] = hexes[k]!;
      if (!tokens.has(`world-${w}-plinth-${cells[0]}`)) { tokens.set(`world-${w}-plinth-${cells[0]}`, lit!); tokens.set(`world-${w}-plinth-${cells[0]}-lo`, lo!); }
    });
  }
}
for (const [k, v] of Object.entries({
  'mock-hull': '#6f97b8', 'mock-hull-lo': '#4d7393', 'mock-hull-line': '#2f4a63', 'mock-oar': '#b98a5e', 'mock-rope': '#e2cf9e', 'mock-crystal': '#d4c6ff', 'mock-crystal-lo': '#8f7ad8', 'mock-crystal-hi': '#f6f3ff', 'mock-cap': '#7fd9c9', 'mock-cap-lo': '#4fae9f', 'mock-gill': '#2f6f66', 'mock-lilac-lo': '#9a6fb8', 'mock-lilac-spot': '#efdcf7',
  'mock-bark': '#8a7466', 'mock-bark-lo': '#5f4f4a',
})) tokens.set(k, v);
export const color = (t: string) => tokens.get(t) ?? '#f0f';

/** Mix two hex colours: `t` of the way from a to b. */
const mix = (a: string, b: string, t: number): string => '#' + [1, 3, 5].map((k) => {
  const x = parseInt(a.slice(k, k + 2), 16), y = parseInt(b.slice(k, k + 2), 16);
  return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
}).join('');
/**
 * A mock palette for a world not in the design doc, from a few anchors: its shaded and plinth tones
 * are the anchors darkened toward the night, as the doc's palettes are.
 */
export function palette(world: string, a: { sky: [string, string, string]; grass: string; stone: string; path: string; water: string; leaf: string; bloom: [string, string, string] }): void {
  const night = a.sky[0];
  const set = (k: string, v: string) => tokens.set(`world-${world}-${k}`, v);
  set('sky-top', a.sky[0]); set('sky-mid', a.sky[1]); set('sky-low', a.sky[2]);
  set('line', mix(a.stone, night, 0.82));
  set('grass', a.grass); set('grass-alt', mix(a.grass, night, 0.06));
  set('cap', mix(a.grass, night, 0.3)); set('cap-lo', mix(a.grass, night, 0.42));
  set('side', a.stone); set('side-lo', mix(a.stone, night, 0.38));
  set('path', a.path); set('kerb', mix(a.path, a.stone, 0.5)); set('kerb-lo', mix(a.stone, night, 0.3));
  set('soil', mix(a.stone, night, 0.7)); set('water', a.water);
  set('leaf', a.leaf); set('leaf-lo', mix(a.leaf, night, 0.3));
  a.bloom.forEach((b, k) => set(`bloom-${k + 1}`, b));
  set('arch', mix(a.stone, night, 0.6));
  [0.15, 0.32, 0.48, 0.62].forEach((t, k) => { set(`plinth-${k + 1}`, mix(a.stone, night, t)); set(`plinth-${k + 1}-lo`, mix(a.stone, night, t + 0.2)); });
}
const GLOWS = `<radialGradient id="glow-teal"><stop offset="0" stop-color="${color('world-glade-bloom-3')}" stop-opacity="0.9"/><stop offset="0.4" stop-color="${color('world-glade-bloom-1')}" stop-opacity="0.4"/><stop offset="1" stop-color="${color('world-glade-bloom-1')}" stop-opacity="0"/></radialGradient>`;

// ---- Pieces the kit doesn't have, by kind.
const toad = (kit: A, x: number, y: number, s: number) => mushroom(kit, x, y, s, { h: 10, r: 7, glow: 0.6 });
Object.assign(EXTRA, {
  'great-cap': greatCap,
  'glow-shroom': (kit: A, x: number, y: number, s: number) => mushroom(kit, x, y, s, { h: 22, r: 13, glow: 0.8, lean: 2 }),
  'lilac-shroom': (kit: A, x: number, y: number, s: number) => mushroom(kit, x, y, s, { h: 16, r: 10, cap: 'lilac', glow: 0.6, lean: -2 }),
  'small-shroom': toad,
  moonstone, 'lantern-tower': lanternTower, fountain, 'ruin-arch': ruinArch, greenhouse, column,
  'shell-house': shellHouse, lotus, sundial, 'giant-hive': giantHive, hives, lighthouse, 'boat-house': boatHouse, rainbow, prism,
  crystals, geode, 'heart-sapling': heartSapling,
});

// ---- Layout helpers.
export interface Layout {
  readonly id: string; readonly world: string; readonly title: string; readonly sub: string; readonly island: Island;
  /** An island as the game has it: shown, not checked. */
  readonly asBuilt?: boolean;
  /** Drawn by the game's renderer (its pieces are all in the game's kit), not the mock's copy. */
  readonly game?: boolean;
}
export const P = (kind: string, i: number, j: number, extra: A = {}): Prop => ({ kind, i, j, sub: 0.6, ...extra }) as Prop;
/** Tiles from a function over a grid: null leaves the cell open sky. */
export function tiles(ni: number, nj: number, f: (i: number, j: number) => Partial<Tile> | null): Tile[] {
  const out: Tile[] = [];
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    const t = f(i, j);
    if (t) out.push({ i, j, e: 0, kind: 'grass', ...t });
  }
  return out;
}
export const dist = (i: number, j: number, ci: number, cj: number) => Math.hypot(i + 0.5 - ci, j + 0.5 - cj);
export const on = (cells: readonly (readonly [number, number])[], i: number, j: number) => cells.some(([a, b]) => a === i && b === j);
const BEDDED = new Set(['bloom-dome', 'rose-dome', 'seedlings']);
/**
 * An island from its tiles and pieces. A dome or seedlings stands in a bed, so its tile becomes a
 * planter; each chapter stone stands beside its path cell, on the first free grass tile next to it.
 */
export function island(id: string, world: string, t: Tile[], props: Prop[], stones: [number, number][], faces: Face[] = [], stairs: Stair[] = [], spots: SpotDef[] = []): Island {
  const key = (i: number, j: number) => `${i},${j}`;
  const bedded = new Set(props.filter((p) => BEDDED.has(p.kind)).map((p) => key(p.i, p.j)));
  const all = t.map((x) => (bedded.has(key(x.i, x.j)) ? { ...x, kind: 'planter' as const } : x));
  const at = new Map(all.map((x) => [key(x.i, x.j), x]));
  // A hero on its 2 x 2's front tile (u, v at 0.1) takes the whole square.
  const spans = props.filter((p) => p.u === 0.1 && p.v === 0.1).flatMap((p) => [key(p.i - 1, p.j - 1), key(p.i - 1, p.j), key(p.i, p.j - 1)]);
  const taken = new Set([...props.map((p) => key(p.i, p.j)), ...spans, ...stairs.map((x) => key(x.i, x.j))]);
  const placed = stones.map(([i, j]) => {
    const spot = [[i, j - 1], [i - 1, j], [i, j + 1], [i + 1, j], [i - 1, j - 1], [i + 1, j - 1], [i - 1, j + 1], [i + 1, j + 1]].find(([a, b]) => at.get(key(a!, b!))?.kind === 'grass' && !taken.has(key(a!, b!)));
    const [a, b] = spot ?? [i, j];
    taken.add(key(a!, b!));
    return { i: a!, j: b! };
  });
  return ({ id, area: id, world, tiles: all, faces, stairs, props, stones: placed, spots }) as unknown as Island;
}


// ---- Drawing: each island centred in its frame.
const FW = 400, FH = 330;
function frameFor(isl: Island) {
  const xs: number[] = [], ys: number[] = [];
  for (const t of isl.tiles) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { xs.push((t.i + a! - t.j - b!) * 20); ys.push((t.i + a! + t.j + b!) * 10 - t.e); }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // A wide island gets a wider frame (shown at the same size, so drawn smaller), with a margin.
  const w = Math.max(FW, x1 - x0 + 40), h = (w / FW) * FH;
  // Leave room above for the tallest pieces and below for the plinth.
  return { w, h, ox: w / 2 - (x0 + x1) / 2, oy: h / 2 - (y0 + y1) / 2 + 22 };
}
export function svg(l: Layout): string {
  const frame = frameFor(l.island);
  const T = worldTheme(l.world as A);
  const r = resolveIsland(l.island, fullyPlanted(l.island));
  const shapes: Shape[] = l.game ? drawBuilt(r, { frame, stones: true }) : drawIsland(r, { frame, stones: true });
  return toSvg(shapes, color, frame.w, frame.h, T.sky).replace('<defs>', `<defs>${GLOWS}`);
}
// The placement rules, with the new pieces standing in as kit pieces (as the Orchard mock checked).
/** Print the placement rules' findings for each mock island (not the built ones). */
export function checkAll(list: readonly Layout[]): void {
  for (const l of list.filter((x) => !x.asBuilt)) {
  // A hero stands as the cottage (it may span a 2 x 2); the other new pieces as a round tree.
  const HEROES = new Set(['great-cap', 'ruin-arch', 'greenhouse', 'lotus', 'giant-hive', 'rainbow', 'geode', 'heart-sapling', 'boat-house']);
  const asKit = { ...l.island, props: l.island.props.map((p) => ({ ...p, kind: HEROES.has(p.kind) ? 'cottage' : (p.kind as string) === 'fountain' ? 'lily' : EXTRA[p.kind] ? 'round-tree' : p.kind })) } as Island;
  const problems = [...checkLayout(asKit), ...checkIsland(resolveIsland(asKit, fullyPlanted(asKit)))];
  console.log(`${l.title}: ${problems.length ? problems.join('; ') : 'rules pass'}`);
  }
}

export const page = (title: string, lede: string, list: Layout[], cols: number, extra = '') => `<!doctype html><html><head><style>
body{margin:0;background:#141526;color:#efe8f2;font:15px/1.45 Figtree,system-ui,sans-serif;width:${cols * 430 + 60}px;padding:32px 30px;box-sizing:border-box}
h1{font-size:28px;margin:0 0 4px} .lede{color:#c9c2d6;margin:0 0 22px;max-width:1500px}
.grid{display:grid;grid-template-columns:repeat(${cols},1fr);gap:16px}
figure{margin:0;background:#1f2036;border-radius:14px;overflow:hidden} svg{display:block;width:100%;height:auto}
figcaption{padding:9px 13px 13px;display:flex;flex-direction:column;gap:2px}figcaption span{color:#b7b0c6;font-size:13.5px}
.box{background:#1f2036;border-radius:14px;padding:14px 20px;margin-top:20px} h2{font-size:18px;margin:0 0 6px} ul{margin:0;padding-left:20px} li{margin:0 0 5px}
</style></head><body><h1>${title}</h1><p class="lede">${lede}</p>
<div class="grid">${list.map((l) => `<figure>${svg(l)}<figcaption><b>${l.title}</b><span>${l.sub}</span></figcaption></figure>`).join('')}</div>${extra}</body></html>`;

