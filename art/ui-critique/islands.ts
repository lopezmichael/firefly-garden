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
import { circleD, ellipseD, toSvg } from '../../apps/game/src/view/island/paint.ts';
import type { Shape } from '../../apps/game/src/view/island/paint.ts';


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
copyFileSync(join(ROOT, 'apps/game/e2e/screens-out/01-home-first.png'), join(OUT, 'today-home.png'));

/**
 * Pip at rest, as the scene paints Pip (`paintPip` in view/island/scene.ts, which moves), at `k`
 * times the size, standing at the cottage door (`PIP` in ui/island.ts).
 */
function pip(k: number, x = 186, y = 102): Shape[] {
  const ink = { stroke: 'isle-ink', width: 0.8 * k } as const;
  const wing = (side: -1 | 1, a: number): Shape => {
    const ox = x + side * 1.5 * k, oy = y - 6 * k, c = Math.cos(a * side), sn = Math.sin(a * side);
    const pt = (u: number, v: number) => { const ux = u * side * k, vy = v * k; return `${(ox + ux * c - vy * sn).toFixed(1)} ${(oy + ux * sn + vy * c).toFixed(1)}`; };
    return { d: `M${pt(0, 0)} C${pt(4, -6)} ${pt(10, -4)} ${pt(8, -0.5)} C${pt(6, 2)} ${pt(2, 1.5)} ${pt(0, 0.5)} Z`, fill: 'isle-light', opacity: 0.75, ...ink };
  };
  return [
    { glow: 'mote', cx: x, cy: y + 2 * k, rx: 16 * k, ry: 16 * k, opacity: 0.9 },
    wing(-1, -0.2), wing(1, -0.5),
    { d: ellipseD(x, y + 2 * k, 4.6 * k, 5.2 * k), fill: 'isle-lantern-2', ...ink },
    { d: circleD(x, y - 6 * k, 3.4 * k), fill: 'world-rose-line', ...ink },
    { d: circleD(x - 1.2 * k, y - 6.4 * k, 0.7 * k), fill: 'isle-light' },
    { d: circleD(x + 1.2 * k, y - 6.4 * k, 0.7 * k), fill: 'isle-light' },
    { d: `M${(x - 1.5 * k).toFixed(1)} ${(y - 9 * k).toFixed(1)} q${-1.5 * k} ${-3 * k} ${-3 * k} ${-3.5 * k} M${(x + 1.5 * k).toFixed(1)} ${(y - 9 * k).toFixed(1)} q${1.5 * k} ${-3 * k} ${3 * k} ${-3.5 * k}`, stroke: 'isle-ink', width: 0.7 * k, round: true },
    { d: circleD(x - 4.6 * k, y - 12.6 * k, 0.9 * k), fill: 'isle-lantern-1' },
    { d: circleD(x + 4.6 * k, y - 12.6 * k, 0.9 * k), fill: 'isle-lantern-1' },
  ];
}

function write(name: string, planted: Map<string, string>, over: Record<string, string> = {}, extra: Shape[] = []): void {
  const color = (t: string): string => {
    const v = over[t] ?? tokens.get(t);
    if (!v) throw new Error(`no token --ff-${t}`);
    return v;
  };
  writeFileSync(join(OUT, `${name}.svg`), toSvg([...drawIsland(resolveIsland(ROSE_BED_ISLAND, planted)), ...extra], color, w, h));
}

const full = new Map(fullyPlanted(ROSE_BED_ISLAND));
write('rose-full', full);
write('rose-bare', new Map(), {}, pip(1));
// Q10: the bare island without its flat Pip, for the original Pip to stand in.
write('rose-bare-nopip', new Map());
// Q8: today's cap; the cap a step toward the button's seal red; the cap at the seal itself.
write('cap-today', full);
write('cap-toward', full, { 'isle-cap': '#d65a58', 'isle-cap-lo': '#b2424a' });
write('cap-seal', full, { 'isle-cap': '#b8432c', 'isle-cap-lo': '#933322' });
console.log(`islands → ${OUT} (${w} × ${h})`);
