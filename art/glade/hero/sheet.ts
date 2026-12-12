// The Glade's hero options (plan slice B1), each standing on the Glade's terrace in place of today's
// stand-in tree, drawn by the island renderer with the Glade's palette. Reference only.
//   node art/glade/hero/sheet.ts        writes art/glade/hero/out/glade-heroes.png
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { GLADE_ISLAND } from '../../../apps/game/src/state/island/glade.ts';
import { resolveIsland } from '../../../apps/game/src/state/island/types.ts';
import type { Island, Prop } from '../../../apps/game/src/state/island/types.ts';
import { toSvg } from '../../../apps/game/src/view/island/paint.ts';
import { worldTheme } from '../../../apps/game/src/view/island/theme.ts';
import { drawIsland, EXTRA } from '../../orchard/draw.ts';
import { capOverLog, greatCap, ringOfGiants, shelfStump } from './heroes.ts';

const OPTIONS = [
  { kind: 'great-cap', fn: greatCap, title: 'A · The great glow-cap', sub: 'The spec\'s pick: one giant teal mushroom over the terrace, a ring on its stem, its gills lighting the ground, small caps at its foot' },
  { kind: 'ring', fn: ringOfGiants, title: 'B · A ring of giants', sub: 'A fairy ring of six mushrooms, teal and lilac, tall at the back and small at the front, round a mossy clearing where fireflies gather' },
  { kind: 'log', fn: capOverLog, title: 'C · The cap over the hollow log', sub: 'A great cap arching up from an old hollow log, its mouth glowing at the path, bracket fungi on the bark. Echoes the hollow-log doors' },
  { kind: 'stump', fn: shelfStump, title: 'D · The shelf stump', sub: 'An old broken stump climbed by glowing shelf fungi, tier on tier, a cap on its crown and a lit hollow low in the trunk' },
] as const;
for (const o of OPTIONS) EXTRA[o.kind] = (kit, x, y, s) => o.fn(kit, x, y, s);

// Mock colours: the Glade's caps and gills, and bark for the log and stump (garden-worlds.md section 6's teal family).
const css = readFileSync(join(import.meta.dirname, '../../../apps/game/src/theme.css'), 'utf8');
const tokens = new Map([...css.matchAll(/--ff-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1]!, m[2]!]));
for (const [k, v] of Object.entries({
  'mock-cap': '#7fd9c9', 'mock-cap-lo': '#4fae9f', 'mock-gill': '#2f6f66',
  'mock-lilac-lo': '#9a6fb8', 'mock-lilac-spot': '#efdcf7', 'mock-bark': '#8a7466', 'mock-bark-lo': '#5f4f4a',
})) tokens.set(k, v);
const color = (t: string) => tokens.get(t) ?? '#f0f';
const TEAL = `<radialGradient id="glow-teal"><stop offset="0" stop-color="${color('world-glade-bloom-3')}" stop-opacity="0.9"/><stop offset="0.4" stop-color="${color('world-glade-bloom-1')}" stop-opacity="0.4"/><stop offset="1" stop-color="${color('world-glade-bloom-1')}" stop-opacity="0"/></radialGradient>`;

const FRAME = { w: 360, h: 280, ox: 180, oy: 92 };
const T = worldTheme('glade');
const withHero = (kind: string): Island => ({
  ...GLADE_ISLAND,
  props: [...GLADE_ISLAND.props.filter((p) => !(p.i === 1 && p.j === 1)), { kind, i: 1, j: 1, sub: 0.6, scale: 1 } as unknown as Prop],
});
const svg = (kind: string) => toSvg(drawIsland(resolveIsland(withHero(kind), new Map()), { frame: FRAME, stones: true }), color, FRAME.w, FRAME.h, T.sky)
  .replace('<defs>', `<defs>${TEAL}`);
const figs = OPTIONS.map((o) => `<figure><div class="isl">${svg(o.kind)}</div><figcaption><b>${o.title}</b><span>${o.sub}</span></figcaption></figure>`).join('');

const html = `<!doctype html><html><head><style>
body{margin:0;background:#0f2229;color:#e6f2ec;font:15px/1.45 Figtree,system-ui,sans-serif;width:1720px;padding:36px 40px;box-sizing:border-box}
h1{font-size:30px;margin:0 0 4px} .lede{color:#b9d6cc;margin:0 0 24px;max-width:1350px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
figure{margin:0;background:#173039;border-radius:14px;overflow:hidden}
.isl svg{display:block;width:100%;height:auto}
figcaption{padding:10px 14px 14px;display:flex;flex-direction:column;gap:2px}figcaption span{color:#a9c7bd;font-size:13.5px}
.box{background:#173039;border-radius:14px;padding:16px 22px;margin-top:22px} h2{font-size:19px;margin:0 0 6px} ul{margin:0;padding-left:20px} li{margin:0 0 5px}
</style></head><body>
<h1>The Mushroom Glade's hero: four options (slice B1)</h1>
<p class="lede">Each stands on the Glade's back terrace, where the stand-in round tree is today, drawn by the game's island renderer in the Glade's palette. The rest of the island is the stand-in from slice A5 (the real layout is slice B2). The Rose Bed's hero is already a mushroom cottage, so a mushroom house is left out. Cap, gill and bark colours are mock values to become tokens.</p>
<div class="grid">${figs}</div>
<div class="box"><h2>To decide</h2><ul>
<li>Which hero? Any can be mixed: B's ring could circle A's great cap, or C's log could lie at A's foot.</li>
<li>Teal caps with lilac ones among them, or teal alone?</li>
<li>The hero is free and always there, as on the other islands. The others could come back as wonders in B2 (the Orchard's windmill did).</li>
</ul></div>
</body></html>`;

const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1720, height: 900 }, deviceScaleFactor: 1.5 });
await pg.setContent(html);
await pg.screenshot({ path: join(out, 'glade-heroes.png'), fullPage: true });
// Each hero up close, for judging the drawing.
await pg.setContent(`<body style="margin:0;background:#0f2229;display:grid;grid-template-columns:repeat(4,${FRAME.w}px)">${OPTIONS.map((o) => svg(o.kind)).join('')}</body>`);
await pg.setViewportSize({ width: FRAME.w * 4, height: FRAME.h });
await pg.screenshot({ path: join(out, 'close.png'), clip: { x: 0, y: 0, width: FRAME.w * 4, height: 200 } });
await b.close();
