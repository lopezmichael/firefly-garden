/**
 * Draws the Rose Bed with the game's island renderer and with the prototype that drew the boards
 * (`art/island/render.py`), and reports how far apart they are: the share of pixels that differ
 * and a side-by-side image (prototype, game, difference) in `art/island/out/`.
 *
 *   node scripts/island-compare.ts [--empty]
 *
 * Needs python3 and the preinstalled Chromium. The island is planted as the board was (everything
 * but the front border, which the board left out) and drawn without chapter stones.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ROSE_BED_ISLAND } from '../apps/game/src/state/island/rose-bed.ts';
import { fullyPlanted, resolveIsland } from '../apps/game/src/state/island/types.ts';
import { drawIsland, ISLAND_FRAME } from '../apps/game/src/view/island/island.ts';
import { toSvg } from '../apps/game/src/view/island/paint.ts';
import { worldTheme } from '../apps/game/src/view/island/theme.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'art/island/out');
const empty = process.argv.includes('--empty');

const css = readFileSync(join(ROOT, 'apps/game/src/theme.css'), 'utf8');
const tokens = new Map([...css.matchAll(/--ff-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1]!, m[2]!]));
const color = (t: string): string => {
  const v = tokens.get(t);
  if (!v) throw new Error(`no token --ff-${t}`);
  return v;
};

const planted = empty ? new Map<string, string>() : new Map([...fullyPlanted(ROSE_BED_ISLAND)].filter(([id]) => id !== 'border'));
const { w, h } = ISLAND_FRAME;
const ours = toSvg(drawIsland(resolveIsland(ROSE_BED_ISLAND, planted)), color, w, h, worldTheme('rose').sky);
mkdirSync(OUT, { recursive: true });
const name = empty ? 'rose-bed-empty' : 'rose-bed';
writeFileSync(join(OUT, `${name}.game.svg`), ours);
const refPath = join(OUT, `${name}.ref.svg`);
execFileSync('python3', [join(ROOT, 'art/island/render.py'), refPath, ...(empty ? ['--empty'] : [])], { stdio: 'ignore' });
const ref = readFileSync(refPath, 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w * 3, height: h }, deviceScaleFactor: 1 });
const dataUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
await page.setContent(`<body style="margin:0;background:#000"><canvas id="c" width="${w * 3}" height="${h}"></canvas></body>`);
// Runs in the page (this script is typed without the DOM): both images onto one canvas, then the difference.
const IN_PAGE = `async ([a, b, W, H]) => {
  const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  const g = document.getElementById('c').getContext('2d');
  g.drawImage(ia, 0, 0);
  g.drawImage(ib, W, 0);
  const da = g.getImageData(0, 0, W, H).data, db = g.getImageData(W, 0, W, H).data;
  const diff = g.createImageData(W, H);
  let n = 0;
  for (let k = 0; k < da.length; k += 4) {
    const off = Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) > 48;
    if (off) n++;
    diff.data[k] = off ? 255 : da[k] / 4; diff.data[k + 1] = off ? 80 : da[k + 1] / 4; diff.data[k + 2] = off ? 80 : da[k + 2] / 4; diff.data[k + 3] = 255;
  }
  g.putImageData(diff, 2 * W, 0);
  return n / (da.length / 4);
}`;
const differ = Number(await page.evaluate(`(${IN_PAGE})(${JSON.stringify([dataUrl(ref), dataUrl(ours), w, h])})`));
await page.locator('#c').screenshot({ path: join(OUT, `${name}.compare.png`) });
await browser.close();
console.log(`${name}: ${(differ * 100).toFixed(2)}% of pixels differ → art/island/out/${name}.compare.png`);
