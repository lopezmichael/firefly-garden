import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const OUT = join(import.meta.dirname, 'out');
import { chromium } from 'playwright';
const { pages, catalog } = JSON.parse(readFileSync(join(OUT, 'pages.json'), 'utf8'));
const BAND = { restore: '#86c6c4', grow: '#9cc77f', wonder: '#f3c55e' };
const crop = (svg) => `<div class="isl">${svg}</div>`;
const fig = (svg, title, sub) => `<figure>${crop(svg)}<figcaption><b>${title}</b><span>${sub}</span></figcaption></figure>`;
const rows = [6, 7, 8, 9, 10].map((c) => {
  const spots = catalog.filter((s) => s.chapter === c);
  const sum = spots.reduce((a, s) => a + s.price, 0);
  return `<tr class="ch"><td colspan="3">Chapter ${c}</td><td class="num">${sum}</td></tr>` + spots.map((s) =>
    `<tr><td><i style="background:${BAND[s.band]}"></i>${s.name}</td><td>${s.options.join(' · ')}</td><td class="band">${s.band}</td><td class="num">${s.price}</td></tr>`).join('');
}).join('');
const total = catalog.reduce((a, s) => a + s.price, 0);
const html = `<!doctype html><html><head><style>
body{margin:0;background:#241a38;color:#f6e6c8;font:15px/1.45 Figtree,system-ui,sans-serif;width:1720px;padding:36px 40px;box-sizing:border-box}
h1{font-size:30px;margin:0 0 4px} .lede{color:#e9c9a8;margin:0 0 26px;max-width:1300px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
figure{margin:0;background:#2e2244;border-radius:14px;overflow:hidden}
.isl{height:330px;overflow:hidden}.isl svg{display:block;width:100%;height:auto;margin-top:-18px}
figcaption{padding:10px 14px 14px;display:flex;flex-direction:column}figcaption span{color:#d8bfa8;font-size:13.5px}
.lower{display:grid;grid-template-columns:1.25fr 1fr;gap:28px;margin-top:28px}
table{border-collapse:collapse;width:100%;font-size:13.5px} td{padding:4px 8px;border-bottom:1px solid #3d2f55;vertical-align:top}
tr.ch td{font-weight:700;color:#f3c55e;padding-top:12px;border-bottom:1px solid #5a4670}
td.num{text-align:right;font-variant-numeric:tabular-nums} td.band{color:#c9b3a0;text-transform:capitalize}
i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:middle;border:1px solid #3b2745}
h2{font-size:19px;margin:0 0 8px} ul{margin:0 0 18px;padding-left:20px} li{margin:0 0 6px}
.k{display:inline-flex;align-items:center;margin-right:16px}
.box{background:#2e2244;border-radius:14px;padding:18px 22px}
</style></head><body>
<h1>The Orchard, whole: mock for slice B2</h1>
<p class="lede">The Orchard island as it would ship in slice C. It is drawn by the game's own island renderer, with the new pieces added for this mock. The footprint, chapter stones and bridges are the ones the game already has. The layout passes the placement rules. Prices are a draft: method D's 1,435 coins, split along the Rose Bed's curve. Slice C reprices them in the model.</p>
<div class="grid">
${fig(pages.first, 'First visit', 'Free and always there: the big old fruit tree with its swing on the top terrace, three burrow doors, the walls, the chapter stones')}
${fig(pages.ch7, 'After chapter 7', 'The path, the first two rows, two patches, the well, the hives and the first wonder (the windmill)')}
${fig(pages.finished, 'Finished', 'All 23 spots planted with their first look. The hedgehog has moved in behind the lit door by the hives')}
${fig(pages.map, 'Where each spot opens', 'Each dot is a spot, numbered by the chapter that opens it and coloured by band')}
</div>
<div class="lower">
<div class="box"><h2>The catalog: 23 spots, ${total} coins</h2>
<div style="margin-bottom:6px"><span class="k"><i style="background:${BAND.restore}"></i>Restore 5 · 210</span><span class="k"><i style="background:${BAND.grow}"></i>Grow 15 · 840</span><span class="k"><i style="background:${BAND.wonder}"></i>Wonder 3 · 385</span></div>
<table>${rows}</table></div>
<div class="box">
<h2>Layout</h2>
<ul>
<li><b>Three heights, like the Rose Bed.</b> Ground (0): two arms of the L, the orchard rows on the right and the path on the left. An L-shaped terrace (14) wraps the top terrace (28), a 2 × 2 under the hero tree.</li>
<li><b>Fruit trees in rows.</b> Three rows on the right arm, opening in chapters 6, 7 and 10. Each row offers apples, pears or plums. The old pear stands on the terrace's front corner.</li>
<li><b>The path climbs</b> from the Rose Bed's bridge to the hero tree, by two flights of stairs (a chapter 9 spot, as on the Rose Bed). The far landing to the next island is on the terrace by the stairs.</li>
<li><b>Burrow doors:</b> one in the hero's terrace wall and two in the L terrace's. The <b>hedgehog</b> is the Orchard's friend: it moves in when the island is finished.</li>
<li><b>New kit pieces</b> (from garden-worlds.md section 10's list): well, windmill, cider press, beehives, scarecrow, apple cart, grape arbor, picnic, picket fence, bunting and the hedgehog. Plums need a new purple token.</li>
</ul>
<h2>Pricing (draft)</h2>
<ul>
<li>Spots open by chapter: 115 · 325 · 270 · 370 · 355, the same shape as the Rose Bed's curve (115 · 325 · 270 · 370 · 370). Ladders: rows 45 → 55 → 65, patches 40 → 55 → 65. Wonders: 110, 135, 140.</li>
<li><code>requires</code>: lamps and stairs need the path; the far landing needs the stairs; the bunting hangs between rows 1 and 2.</li>
<li>Slice C reprices it in the model, with the coins players carry over from the Rose Bed.</li>
</ul>
<h2>To decide</h2>
<ul>
<li>Is this the island? Move, add or drop any spot or piece.</li>
<li>Is the hedgehog the friend?</li>
<li>Is the windmill a wonder? It was a hero option.</li>
<li>Under the L's inner corner the plinth shows a dark notch (the footprint the chain already uses). Keep it, or fill the corner?</li>
</ul></div></div></body></html>`;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1720, height: 1000 }, deviceScaleFactor: 1.5 });
await pg.setContent(html);
await pg.screenshot({ path: join(OUT, 'orchard-b2.png'), fullPage: true });
await b.close();
