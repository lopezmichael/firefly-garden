// The whole Orchard mock (plan slice B2, approved by Michael 2026-12-11). Reference only, not shipped:
// slice C ports this layout into apps/game/src/state/island/orchard.ts and the pieces into view/island/props.ts.
//   node art/orchard/mock.ts            writes art/orchard/out/pages.json and quick.png
//   node art/orchard/sheet.mjs          writes art/orchard/out/orchard-b2.png (the board Michael approved)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { join } from 'node:path';
const R = '../../apps/game/src/';
const { resolveIsland, fullyPlanted } = await import(R + 'state/island/types.ts');
const { checkLayout } = await import(R + 'state/island/rules.ts');
const { ISLAND_FRAME } = await import(R + 'view/island/island.ts');
const { project } = await import(R + 'view/island/geo.ts');
const { toSvg } = await import(R + 'view/island/paint.ts');
const { worldTheme } = await import(R + 'view/island/theme.ts');
const { drawIsland, EXTRA } = await import('./draw.ts');
const P = await import('./pieces.ts');
type A = any;

EXTRA['hero-tree'] = P.heroTree;
EXTRA['apple-tree'] = P.fruitTree(0);
EXTRA['pear-tree'] = P.fruitTree(1);
EXTRA['plum-tree'] = P.fruitTree(2);
EXTRA.windmill = P.windmill;
EXTRA['cider-press'] = P.ciderPress;
EXTRA.well = P.well;
EXTRA.hives = P.hives;
EXTRA.scarecrow = P.scarecrow;
EXTRA.cart = P.cart;
EXTRA.arbor = P.arbor;
EXTRA.picnic = P.picnic;
EXTRA.fence = P.fence;
EXTRA.hedgehog = P.hedgehog;
EXTRA['@string'] = (kit: A, _x: number, _y: number, _s: number, p: A) => P.bunting(kit, p.x1, p.y1, p.x2, p.y2);

const CUT = (i: number, j: number) => i >= 5 && j >= 5;
const height = (i: number, j: number) => (i <= 1 && j <= 1 ? 28 : i <= 4 && j <= 4 ? 14 : 0);
const tiles: A[] = [];
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (!CUT(i, j)) tiles.push({ i, j, e: height(i, j), kind: 'grass' });
const tile = (i: number, j: number, kind: string) => ({ i, j, e: height(i, j), kind });
const prop = (kind: string, i: number, j: number, sub = 0.6, extra: A = {}) => ({ kind, i, j, sub, ...extra });
const one = (id: string, name: string, props: A[]) => ({ id, name, props });
function bed(id: string, cells: [number, number][]) {
  const look = (lid: string, name: string, kind: string) => ({ id: lid, name, tiles: cells.map(([a, b]) => tile(a, b, 'planter')), props: cells.map(([a, b]) => prop(kind, a, b)) });
  return { id, at: { i: cells[0]![0], j: cells[0]![1] }, size: 2, looks: [look('berry', 'Strawberry bed', 'rose-dome'), look('bloom', 'Bloom bed', 'bloom-dome'), look('seedling', 'Seedling bed', 'seedlings')] };
}
const row = (id: string, at: [number, number][], first: string) => ({ id, at: { i: at[0]![0], j: at[0]![1] }, size: 1, looks: [one(first, first, at.map(([i, j]) => prop(`${first}-tree`, i, j)))] });

// The catalog (draft prices: method D's 1,435 split by world-economy.md's curve; slice C reprices).
export const CATALOG = [
  { id: 'path', name: 'The orchard path', band: 'restore', chapter: 6, price: 30, options: ['Flagstones', 'Bark chips', 'Clover'] },
  { id: 'well', name: 'The old well', band: 'restore', chapter: 7, price: 50, options: ['Stone well', 'Timber well'] },
  { id: 'lamps', name: 'Path lamps (four)', band: 'restore', chapter: 8, price: 45, options: ['Round lamps', 'Lantern posts'], requires: ['path'] },
  { id: 'stairs', name: 'Terrace stairs (two flights)', band: 'restore', chapter: 9, price: 40, options: ['Stone', 'Timber'], requires: ['path'] },
  { id: 'landing', name: 'The far landing', band: 'restore', chapter: 10, price: 45, options: ['Plank landing', 'Stone landing'], requires: ['stairs'] },
  { id: 'row-1', name: 'First row (two trees)', band: 'grow', chapter: 6, price: 45, options: ['Apples', 'Pears', 'Plums'] },
  { id: 'patch-1', name: 'Terrace patch', band: 'grow', chapter: 6, price: 40, options: ['Strawberry bed', 'Pumpkin patch', 'Bloom bed'] },
  { id: 'row-2', name: 'Second row', band: 'grow', chapter: 7, price: 55, options: ['Pears', 'Apples', 'Plums'] },
  { id: 'patch-2', name: 'Path patch', band: 'grow', chapter: 7, price: 55, options: ['Strawberry bed', 'Pumpkin patch', 'Bloom bed'] },
  { id: 'hives', name: 'The beehives', band: 'grow', chapter: 7, price: 55, options: ['Straw skeps', 'Painted boxes'] },
  { id: 'cart', name: 'By the stairs', band: 'grow', chapter: 8, price: 55, options: ['Apple cart', 'Crates of fruit'] },
  { id: 'arbor', name: 'The arbor', band: 'grow', chapter: 8, price: 65, options: ['Grape arbor', 'Rose arbor'] },
  { id: 'wall-1', name: 'Terrace wall', band: 'grow', chapter: 8, price: 45, options: ['Lit window', 'Ivy', 'Round arch'] },
  { id: 'scarecrow', name: 'Between the rows', band: 'grow', chapter: 8, price: 60, options: ['Scarecrow', 'Wheelbarrow'] },
  { id: 'old-pear', name: 'The old pear', band: 'grow', chapter: 9, price: 75, options: ['Old pear', 'Fig tree'] },
  { id: 'patch-3', name: 'Long bed', band: 'grow', chapter: 9, price: 65, options: ['Strawberry bed', 'Pumpkin patch', 'Bloom bed'] },
  { id: 'picnic', name: 'The quiet corner', band: 'grow', chapter: 9, price: 55, options: ['Picnic', 'Bench and cat', 'Birdbath'] },
  { id: 'row-3', name: 'Third row', band: 'grow', chapter: 10, price: 65, options: ['Plums', 'Apples', 'Pears'] },
  { id: 'wall-2', name: 'Cliff wall', band: 'grow', chapter: 10, price: 50, options: ['Lit window', 'Ivy', 'Round arch'] },
  { id: 'border', name: 'The row ends', band: 'grow', chapter: 10, price: 55, options: ['Picket fence', 'Lavender'] },
  { id: 'windmill', name: 'The windmill', band: 'wonder', chapter: 7, price: 110, options: ['Windmill'] },
  { id: 'cider', name: 'The cider press', band: 'wonder', chapter: 9, price: 135, options: ['Cider press'] },
  { id: 'bunting', name: 'Harvest bunting', band: 'wonder', chapter: 10, price: 140, options: ['Bunting', 'Firefly jars'], requires: ['row-1', 'row-2'] },
] as const;

const PATH: [number, number][] = [[1, 7], [1, 6], [1, 5], [1, 3]];
export const ISLAND: A = {
  id: 'orchard', area: 'Orchard', world: 'orchard', tiles,
  faces: [
    // Burrow doors: one in the hero's terrace wall, two in the L terrace's (rule 1: ground in front, none side by side).
    { i: 1, j: 0, side: 'R', kind: 'door' }, { i: 4, j: 1, side: 'R', kind: 'door' }, { i: 3, j: 4, side: 'L', kind: 'door' },
    { i: 0, j: 1, side: 'L', kind: 'window' }, { i: 1, j: 1, side: 'R', kind: 'window' },
    { i: 4, j: 0, side: 'R', kind: 'arch' }, { i: 4, j: 4, side: 'R', kind: 'window' }, { i: 0, j: 4, side: 'L', kind: 'window' }, { i: 2, j: 4, side: 'L', kind: 'arch' },
    { i: 7, j: 3, side: 'R', kind: 'window' }, { i: 4, j: 6, side: 'R', kind: 'arch' }, { i: 0, j: 7, side: 'L', kind: 'window' },
  ],
  stairs: [],
  props: [prop('hero-tree', 1, 1, 0.7, { u: 0.1, v: 0.1, scale: 1.0 })],
  stones: [{ i: 2, j: 7 }, { i: 0, j: 7 }, { i: 2, j: 5 }, { i: 2, j: 3 }, { i: 2, j: 1 }],
  spots: [
    { id: 'path', at: { i: 1, j: 6 }, size: 1, looks: [{ id: 'flag', name: 'Flagstones', tiles: PATH.map(([i, j]) => tile(i, j, 'path')) }] },
    { id: 'well', at: { i: 6, j: 1 }, size: 1, looks: [one('stone', 'Stone well', [prop('well', 6, 1)])] },
    { id: 'lamps', at: { i: 0, j: 6 }, size: 1, looks: [one('round', 'Round lamps', [[0, 6], [2, 6], [0, 4], [2, 4]].map(([i, j]) => prop('lamp', i!, j!, 0.7, { scale: 0.95 })))] },
    { id: 'stairs', at: { i: 1, j: 4 }, size: 1, looks: [{ id: 'stone', name: 'Stone', stairs: [{ i: 1, j: 4, axis: 'j', z0: 0, z1: 14 }, { i: 1, j: 2, axis: 'j', z0: 14, z1: 28 }] }] },
    { id: 'landing', at: { i: 0, j: 2 }, size: 1, looks: [one('plank', 'Plank landing', [prop('landing-planks', 0, 2, 0.05, { u: 0.35 })])] },
    row('row-1', [[5, 0], [5, 2]], 'apple'),
    bed('patch-1', [[3, 2], [4, 2], [3, 3], [4, 3]]),
    row('row-2', [[7, 0], [7, 2]], 'pear'),
    bed('patch-2', [[3, 6], [4, 6], [3, 7], [4, 7]]),
    { id: 'hives', at: { i: 4, j: 5 }, size: 1, looks: [one('skeps', 'Straw skeps', [prop('hives', 4, 5)])] },
    { id: 'cart', at: { i: 2, j: 2 }, size: 1, looks: [one('cart', 'Apple cart', [prop('cart', 2, 2)])] },
    { id: 'arbor', at: { i: 0, j: 3 }, size: 1, looks: [one('grape', 'Grape arbor', [prop('arbor', 0, 3)])] },
    { id: 'wall-1', at: { i: 5, j: 3 }, size: 1, looks: [{ id: 'window', name: 'Lit window', faces: [{ i: 4, j: 3, side: 'R', kind: 'window' }] }] },
    { id: 'scarecrow', at: { i: 6, j: 2 }, size: 1, looks: [one('scarecrow', 'Scarecrow', [prop('scarecrow', 6, 2)])] },
    { id: 'old-pear', at: { i: 4, j: 4 }, size: 1, looks: [one('pear', 'Old pear', [prop('pear-tree', 4, 4, 0.6, { scale: 1.2 })])] },
    { ...bed('patch-3', [[4, 0], [4, 1]]), size: 1 },
    { id: 'picnic', at: { i: 0, j: 5 }, size: 1, looks: [one('picnic', 'Picnic', [prop('picnic', 0, 5, 0.3)])] },
    row('row-3', [[5, 4], [7, 4]], 'plum'),
    { id: 'wall-2', at: { i: 7, j: 1 }, size: 1, looks: [{ id: 'window', name: 'Lit window', faces: [{ i: 7, j: 1, side: 'R', kind: 'window' }] }] },
    { id: 'border', at: { i: 6, j: 4 }, size: 1, looks: [one('fence', 'Picket fence', [prop('fence', 6, 4, 0.8)])] },
    { id: 'windmill', at: { i: 3, j: 0 }, size: 1, looks: [one('mill', 'Windmill', [prop('windmill', 3, 0, 0.6, { scale: 0.85 })])] },
    { id: 'cider', at: { i: 3, j: 1 }, size: 1, looks: [one('press', 'Cider press', [prop('cider-press', 3, 1, 0.6, { scale: 0.75 })])] },
    { id: 'bunting', at: { i: 6, j: 0 }, size: 1, looks: [{ id: 'flags', name: 'Bunting', lanterns: { from: { i: 5, j: 0 }, to: { i: 7, j: 0 }, lift: 36, order: 8.5 } }] },
  ],
};

// Checks: totals, the curve, `requires`, and the placement rules (new pieces sized as their nearest kit piece).
const total = CATALOG.reduce((a, s) => a + s.price, 0);
const byCh = [6, 7, 8, 9, 10].map((c) => CATALOG.filter((s) => s.chapter === c).reduce((a, s) => a + s.price, 0));
const bands = Object.fromEntries(['restore', 'grow', 'wonder'].map((b) => [b, CATALOG.filter((s) => s.band === b).reduce((a, s) => a + s.price, 0)]));
console.log({ total, byCh, bands, spots: CATALOG.length });
for (const s of CATALOG) for (const r of (s as A).requires ?? []) if (CATALOG.find((x) => x.id === r)!.chapter > s.chapter) console.log('requires opens later:', s.id, r);
if (new Set(CATALOG.map((s) => s.id)).size !== ISLAND.spots.length || ISLAND.spots.some((s: A) => !CATALOG.find((c) => c.id === s.id))) console.log('catalog and spots differ');
const STAND: Record<string, string> = { 'hero-tree': 'cottage', 'apple-tree': 'fruit-tree', 'pear-tree': 'fruit-tree', 'plum-tree': 'fruit-tree', windmill: 'cone-tree', 'cider-press': 'round-tree', well: 'round-tree', hives: 'hedge', scarecrow: 'topiary', cart: 'bench', arbor: 'round-tree', picnic: 'bench', fence: 'hedge', hedgehog: 'snail' };
const asKit = (p: A) => ({ ...p, kind: STAND[p.kind] ?? p.kind });
const checked = { ...ISLAND, props: ISLAND.props.map(asKit), spots: ISLAND.spots.map((s: A) => ({ ...s, looks: s.looks.map((l: A) => ({ ...l, props: l.props?.map(asKit) })) })) };
console.log('rules:', checkLayout(checked));

// Drawing.
const css = readFileSync(join(import.meta.dirname, R, 'theme.css'), 'utf8');
const tokens = new Map([...css.matchAll(/--ff-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1]!, m[2]!]));
// A plum purple the Orchard would add as a token in slice C.
tokens.set('mock-plum', '#9a5c9a');
const color = (t: string) => tokens.get(t) ?? '#f0f';
const T = worldTheme('orchard');
const F = { ...ISLAND_FRAME, h: 440, oy: 112 };
const friend = { ...ISLAND, props: [...ISLAND.props, prop('hedgehog', 3, 5, 0.2, { u: 0.5, v: 0.25, scale: 0.9 })] };
const svg = (island: A, planted: A, extra = '') => toSvg(drawIsland(resolveIsland(island, planted), { frame: F, stones: true }), color, F.w, F.h, T.sky).replace('</svg>', `${extra}</svg>`);
const BAND: Record<string, string> = { restore: '#86c6c4', grow: '#9cc77f', wonder: '#f3c55e' };
const marks = ISLAND.spots.map((s: A, k: number) => {
  const c = CATALOG.find((x) => x.id === s.id)!;
  const t = tiles.find((x) => x.i === s.at.i && x.j === s.at.j)!;
  const [x, y] = project(F, s.at.i + 0.5, s.at.j + 0.5, t.e);
  return `<g><circle cx="${x}" cy="${y}" r="8.5" fill="${BAND[c.band]}" stroke="#3b2745" stroke-width="1.2"/><text x="${x}" y="${y + 3.3}" font-family="Figtree,sans-serif" font-size="9" font-weight="700" text-anchor="middle" fill="#2a1a28">${c.chapter}</text></g>`;
}).join('');
const empty = new Map();
const pages = {
  finished: svg(friend, fullyPlanted(ISLAND)),
  first: svg(ISLAND, empty),
  map: svg(ISLAND, empty, marks),
  ch7: svg(ISLAND, new Map(ISLAND.spots.filter((s: A) => CATALOG.find((c) => c.id === s.id)!.chapter <= 7).map((s: A) => [s.id, s.looks[0].id]))),
};
const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/pages.json`, JSON.stringify({ pages, catalog: CATALOG, color: Object.fromEntries(tokens) }));
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: F.w * 2, height: F.h }, deviceScaleFactor: 2 });
await pg.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(2,${F.w}px)">${pages.first}${pages.finished}</body>`);
await pg.screenshot({ path: `${out}/quick.png` });
await b.close();
