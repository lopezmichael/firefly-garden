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
import { project } from '../../apps/game/src/view/island/geo.ts';
import { drawIsland, ISLAND_FRAME } from '../../apps/game/src/view/island/island.ts';
import { circleD, crescentD, ellipseD, n, rectD, toSvg } from '../../apps/game/src/view/island/paint.ts';
import { Kit } from '../../apps/game/src/view/island/props.ts';
import { pipFlat } from './pip-flat.ts';
import type { Expr } from './pip-flat.ts';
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

// ---------- B7: chapter stones you can see ----------
// The Rose Bed with its path down, chapter 1 finished, chapter 2 next. Michael picked the lanterns (over
// numbered stepping stones and a seal over today's stone, in git history); they are drawn in three sizes. Each take swaps the kit's stone for
// its own and writes where each stone's number goes (frame units), for the sheet to set in Young Serif.
type StoneLook = 'lit' | 'current' | 'dark';
const STATES: readonly StoneLook[] = ['lit', 'current', 'dark', 'dark', 'dark'];
const withPath = new Map([['path', 'flagstones']]);
const resolved = resolveIsland(ROSE_BED_ISLAND, withPath);
const bases = ROSE_BED_ISLAND.stones.map((st) => project(ISLAND_FRAME, st.i + 0.5, st.j + 0.5, resolved.tiles.get(`${st.i},${st.j}`)?.e ?? 0));
const nearest = (x: number, y: number) => bases.reduce((b, [bx, by], k) => (Math.hypot(bx - x, by - y) < Math.hypot(bases[b]![0] - x, bases[b]![1] - y) ? k : b), 0);
/** A finished chapter's light: the warm pool and a firefly by it. Next chapter: the gold ring and a mote over it. */
const lights = (x: number, y: number, look: StoneLook, top: number): Shape[] =>
  look === 'lit' ? [{ glow: 'warm', cx: x, cy: y - top, rx: 20, ry: 18, opacity: 0.95 }, { glow: 'mote', cx: x + 11, cy: y - top - 6, rx: 6, ry: 6 }, { d: circleD(x + 11, y - top - 6, 1.4), fill: 'isle-mote' }]
    : look === 'current' ? [{ d: ellipseD(x, y + 1, 13, 6.5), stroke: 'gold', width: 1.6, dash: [4, 3] }]
      : [];

const plainStone = Kit.prototype.stone;
/** A in three sizes: as first posted, and two smaller. */
export const LANTERN_SIZES = [['lantern', 1.35], ['lantern-m', 1.1], ['lantern-s', 0.9]] as const;
type Mark = { x: number; y: number; n: number; look: StoneLook };
const designs: Record<string, (kit: Kit, x: number, y: number, look: StoneLook, marks: Mark[], k: number) => Shape[]> = {
  // Today: the small standing stone, as the game draws it, and the scene's lights.
  today: (kit, x, y, look) => [...lights(x, y, look, 15), ...plainStone.call(kit, x, y, 1, 15)],
  // A: a stone lantern, its window numbered; a finished chapter's window lit.
  ...Object.fromEntries(LANTERN_SIZES.map(([id, L]) => [id, (kit: Kit, x: number, y: number, look: StoneLook, marks: Mark[], k: number): Shape[] => {
    const [SL, SR] = kit.T.side;
    const P = (a: number, b: number) => `${n(x + a * L)} ${n(y + b * L)}`;
    const win = look === 'lit' ? 'gold' : look === 'current' ? 'isle-glow-edge' : 'isle-plum';
    marks.push({ x: x - 3.5 * L, y: y - 21 * L, n: k + 1, look });
    return [
      ...lights(x, y, look, 20 * L),
      kit.shadow(x, y, 7.5 * L, 2.6 * L),
      { d: `M${P(-3.5, -1.5)} L${P(0, 0)} L${P(0, -13)} L${P(-3.5, -14.5)} Z`, fill: SL, ...kit.st(0.8) },
      { d: `M${P(0, 0)} L${P(3.5, -1.5)} L${P(3.5, -14.5)} L${P(0, -13)} Z`, fill: SR, ...kit.st(0.8) },
      { d: `M${P(-7, -15.5)} L${P(0, -12)} L${P(0, -26)} L${P(-7, -29.5)} Z`, fill: SL, ...kit.st(0.8) },
      { d: `M${P(0, -12)} L${P(7, -15.5)} L${P(7, -29.5)} L${P(0, -26)} Z`, fill: SR, ...kit.st(0.8) },
      { d: `M${P(-5.8, -16.8)} L${P(-1.2, -14.5)} L${P(-1.2, -25)} L${P(-5.8, -27.3)} Z`, fill: win, opacity: look === 'current' ? 0.7 : 1 },
      { d: `M${P(1.2, -14.5)} L${P(5.8, -16.8)} L${P(5.8, -27.3)} L${P(1.2, -25)} Z`, fill: win, opacity: look === 'current' ? 0.5 : 0.85 },
      { d: `M${P(-9.5, -29)} L${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'world-rose-cap', ...kit.st(0.8) },
      { d: `M${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'world-rose-cap-lo', opacity: 0.8 },
    ];
  }])),
};
for (const [name, design] of Object.entries(designs)) {
  const marks: Mark[] = [];
  Kit.prototype.stone = function (this: Kit, x: number, y: number): Shape[] {
    const k = nearest(x, y);
    return design(this, x, y, STATES[k]!, marks, k);
  };
  const shapes = drawIsland(resolved, { stones: true });
  Kit.prototype.stone = plainStone;
  writeFileSync(join(OUT, `b7-${name}.svg`), toSvg(shapes, (t) => tokens.get(t) ?? (() => { throw new Error(`no token --ff-${t}`); })(), w, h));
  writeFileSync(join(OUT, `b7-${name}.json`), JSON.stringify(marks));
}

// ---------- B11: Pip's emotes ----------
// Pip with a face and, over it, a symbol: in a paper bubble (A) or floating on its own glow (B). Each emote
// is also its own reduced-motion still: the pose and the symbol hold, nothing moves.
type Symbol = 'heart' | 'bang' | 'firefly' | 'moon' | 'none';
function symbol(kind: Symbol, cx: number, cy: number, b: number): Shape[] {
  switch (kind) {
    case 'heart': return [{ d: `M${n(cx)} ${n(cy + 3.8 * b)} C${n(cx - 6 * b)} ${n(cy - 0.4 * b)} ${n(cx - 3 * b)} ${n(cy - 5.4 * b)} ${n(cx)} ${n(cy - 2.2 * b)} C${n(cx + 3 * b)} ${n(cy - 5.4 * b)} ${n(cx + 6 * b)} ${n(cy - 0.4 * b)} ${n(cx)} ${n(cy + 3.8 * b)} Z`, fill: 'seal' }];
    case 'bang': return [{ d: rectD(cx - 0.95 * b, cy - 4.6 * b, 1.9 * b, 5.6 * b), fill: 'isle-ink' }, { d: circleD(cx, cy + 3.1 * b, 1.1 * b), fill: 'isle-ink' }];
    case 'moon': return [{ d: crescentD(cx - 0.6 * b, cy, 4.2 * b, 2.2 * b, -1.6 * b, 3.4 * b), fill: 'gold', stroke: 'world-rose-line', width: 0.45 * b }, { d: circleD(cx + 3.2 * b, cy + 2.8 * b, 0.7 * b), fill: 'gold' }, { d: circleD(cx + 3.6 * b, cy - 4 * b, 0.5 * b), fill: 'gold' }];
    case 'firefly': return [
      { glow: 'mote', cx, cy: cy + 1 * b, rx: 5.5 * b, ry: 5.5 * b },
      { d: `M${n(cx - 0.5 * b)} ${n(cy - 1.5 * b)} C${n(cx - 3.5 * b)} ${n(cy - 4.5 * b)} ${n(cx - 5 * b)} ${n(cy - 1 * b)} ${n(cx - 1 * b)} ${n(cy - 0.5 * b)} Z M${n(cx + 0.5 * b)} ${n(cy - 1.5 * b)} C${n(cx + 3.5 * b)} ${n(cy - 4.5 * b)} ${n(cx + 5 * b)} ${n(cy - 1 * b)} ${n(cx + 1 * b)} ${n(cy - 0.5 * b)} Z`, fill: 'isle-light', stroke: 'isle-ink', width: 0.35 * b },
      { d: ellipseD(cx, cy + 1.3 * b, 1.7 * b, 2.1 * b), fill: 'isle-lantern-2', stroke: 'isle-ink', width: 0.35 * b },
      { d: circleD(cx, cy - 1.6 * b, 1.2 * b), fill: 'isle-ink' },
    ];
    case 'none': return [];
  }
}
/** The symbol in a paper bubble of radius r centred at (cx, cy), its tail to (tx, ty); or floating on its own glow. */
function bubble(kind: Symbol, cx: number, cy: number, r: number, tx: number, ty: number, style: 'bubble' | 'float'): Shape[] {
  if (kind === 'none') return [];
  const b = r / 7.2;
  if (style === 'float') return [{ glow: 'mote', cx, cy, rx: 9 * b, ry: 9 * b, opacity: 0.8 }, ...symbol(kind, cx, cy, 1.15 * b)];
  const a = Math.atan2(ty - cy, tx - cx), side = (s: number): string => `${n(cx + Math.cos(a + s) * r * 0.92)} ${n(cy + Math.sin(a + s) * r * 0.92)}`;
  return [
    { d: `M${side(-0.38)} L${n(tx)} ${n(ty)} L${side(0.38)} Z`, fill: 'paper', stroke: 'world-rose-line', width: 0.8 * b, round: true },
    { d: circleD(cx, cy, r), fill: 'paper', stroke: 'world-rose-line', width: 0.8 * b },
    { d: `M${side(-0.3)} L${side(0.3)}`, stroke: 'paper', width: 1.8 * b, round: true },
    ...symbol(kind, cx, cy, b),
  ];
}
export const EMOTES: readonly { id: string; face: Expr; wave: boolean; sym: Symbol }[] = [
  { id: 'wave', face: 'smile', wave: true, sym: 'none' },
  { id: 'grin', face: 'happy', wave: false, sym: 'heart' },
  { id: 'wonder', face: 'wonder', wave: false, sym: 'bang' },
  { id: 'doze', face: 'sleepy', wave: false, sym: 'moon' },
  { id: 'today', face: 'smile', wave: false, sym: 'firefly' },
];
// The painted Pip's own colours come through as hex.
const color = (t: string): string => (t.startsWith('#') ? t : tokens.get(t) ?? (() => { throw new Error(`no token --ff-${t}`); })());
const restOfHome = drawIsland(resolveIsland(ROSE_BED_ISLAND, full));
for (const e of EMOTES) {
  // Close up: Pip (unit 26) in a 120 x 130 frame, the bubble up and to the right.
  const u = 26, cx = 42, cy = 80;
  for (const style of ['bubble', 'float'] as const) {
    writeFileSync(join(OUT, `b11-${e.id}-${style}.svg`), toSvg([...pipFlat(cx, cy, u, e.face, e.wave), ...bubble(e.sym, cx + 1.75 * u, cy - 2.35 * u, 0.62 * u, cx + 0.95 * u, cy - 1.45 * u, style)], color, 120, 130));
  }
  // At the game's size, by the cottage door (unit 7, about today's Pip's height), the bubble a little bigger than Pip's head.
  const hu = 7, hx = 184, hy = 96;
  writeFileSync(join(OUT, `b11-${e.id}-home.svg`), toSvg([...restOfHome, ...pipFlat(hx, hy, hu, e.face, e.wave), ...bubble(e.sym, hx + 16, hy - 26, 10, hx + 6, hy - 13, 'bubble')], color, w, h));
}
console.log(`islands → ${OUT} (${w} × ${h})`);
