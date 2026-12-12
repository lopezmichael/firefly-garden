/**
 * The islands the UI-critique mocks draw on, written as SVG with the game's own island renderer:
 * the Rose Bed in full bloom and bare (the intro and the wordmark, Q4), and in full bloom with the
 * mushroom cottage's cap in three shades (one red, Q8).
 *
 *   node art/ui-critique/islands.ts
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROSE_BED_ISLAND } from '../../apps/game/src/state/island/rose-bed.ts';
import { fullyPlanted, resolveIsland } from '../../apps/game/src/state/island/types.ts';
import { drawIsland, ISLAND_FRAME } from '../../apps/game/src/view/island/island.ts';
import { toSvg } from '../../apps/game/src/view/island/paint.ts';


const ROOT = join(import.meta.dirname, '../..');
const OUT = join(import.meta.dirname, 'out');
mkdirSync(OUT, { recursive: true });
const css = readFileSync(join(ROOT, 'apps/game/src/theme.css'), 'utf8');
// The root block only (the world blocks below it re-tint the board's tokens).
const root = css.slice(0, css.indexOf('}'));
const tokens = new Map([...root.matchAll(/--ff-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1]!, m[2]!]));
const { w, h } = ISLAND_FRAME;
// No sky: the mocks lay the islands on their own sky. Today's garden, for Q6's reference.
copyFileSync(join(ROOT, 'apps/game/e2e/screens-out/13-garden-first.png'), join(OUT, 'today-garden.png'));

function write(name: string, planted: Map<string, string>, over: Record<string, string> = {}): void {
  const color = (t: string): string => {
    const v = over[t] ?? tokens.get(t);
    if (!v) throw new Error(`no token --ff-${t}`);
    return v;
  };
  writeFileSync(join(OUT, `${name}.svg`), toSvg(drawIsland(resolveIsland(ROSE_BED_ISLAND, planted)), color, w, h));
}

const full = new Map(fullyPlanted(ROSE_BED_ISLAND));
write('rose-full', full);
write('rose-bare', new Map());
// Q8: today's cap; the cap a step toward the button's seal red; the cap at the seal itself.
write('cap-today', full);
write('cap-toward', full, { 'isle-cap': '#d65a58', 'isle-cap-lo': '#b2424a' });
write('cap-seal', full, { 'isle-cap': '#b8432c', 'isle-cap-lo': '#933322' });
console.log(`islands → ${OUT} (${w} × ${h})`);
