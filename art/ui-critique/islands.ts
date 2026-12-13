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
type Face = 'smile' | 'grin' | 'wonder' | 'doze';
function pip(k: number, x = 186, y = 102, face: Face = 'smile', waveWing = false): Shape[] {
  const ink = { stroke: 'isle-ink', width: 0.8 * k } as const;
  const wing = (side: -1 | 1, a: number): Shape => {
    const ox = x + side * 1.5 * k, oy = y - 6 * k, c = Math.cos(a * side), sn = Math.sin(a * side);
    const pt = (u: number, v: number) => { const ux = u * side * k, vy = v * k; return `${(ox + ux * c - vy * sn).toFixed(1)} ${(oy + ux * sn + vy * c).toFixed(1)}`; };
    return { d: `M${pt(0, 0)} C${pt(4, -6)} ${pt(10, -4)} ${pt(8, -0.5)} C${pt(6, 2)} ${pt(2, 1.5)} ${pt(0, 0.5)} Z`, fill: 'isle-light', opacity: 0.75, ...ink };
  };
  return [
    { glow: 'mote', cx: x, cy: y + 2 * k, rx: 16 * k, ry: 16 * k, opacity: 0.9 },
    wing(-1, -0.2), wing(1, waveWing ? -1.1 : -0.5),
    { d: ellipseD(x, y + 2 * k, 4.6 * k, 5.2 * k), fill: 'isle-lantern-2', ...ink },
    { d: circleD(x, y - 6 * k, 3.4 * k), fill: 'world-rose-line', ...ink },
    ...eyes(face, k, x, y - 6.4 * k),
    // The antennae droop when Pip dozes.
    face === 'doze'
      ? { d: `M${n(x - 1.5 * k)} ${n(y - 9 * k)} q${-2.5 * k} ${-1 * k} ${-3.6 * k} ${1 * k} M${n(x + 1.5 * k)} ${n(y - 9 * k)} q${2.5 * k} ${-1 * k} ${3.6 * k} ${1 * k}`, stroke: 'isle-ink', width: 0.7 * k, round: true }
      : { d: `M${n(x - 1.5 * k)} ${n(y - 9 * k)} q${-1.5 * k} ${-3 * k} ${-3 * k} ${-3.5 * k} M${n(x + 1.5 * k)} ${n(y - 9 * k)} q${1.5 * k} ${-3 * k} ${3 * k} ${-3.5 * k}`, stroke: 'isle-ink', width: 0.7 * k, round: true },
    ...(face === 'doze'
      ? [{ d: circleD(x - 5.1 * k, y - 7.8 * k, 0.9 * k), fill: 'isle-lantern-1' }, { d: circleD(x + 5.1 * k, y - 7.8 * k, 0.9 * k), fill: 'isle-lantern-1' }]
      : [{ d: circleD(x - 4.6 * k, y - 12.6 * k, 0.9 * k), fill: 'isle-lantern-1' }, { d: circleD(x + 4.6 * k, y - 12.6 * k, 0.9 * k), fill: 'isle-lantern-1' }]),
  ];
}

/** Pip's eyes, light on the dark head: dots (smile), up-arcs (grin), big rounds (wonder), lids (doze). */
function eyes(face: Face, k: number, x: number, y: number): Shape[] {
  const both = (f: (ex: number) => Shape): Shape[] => [f(x - 1.25 * k), f(x + 1.25 * k)];
  switch (face) {
    case 'smile': return both((ex) => ({ d: circleD(ex, y, 0.7 * k), fill: 'isle-light' }));
    case 'grin': return both((ex) => ({ d: `M${n(ex - 0.8 * k)} ${n(y + 0.4 * k)} Q${n(ex)} ${n(y - 0.9 * k)} ${n(ex + 0.8 * k)} ${n(y + 0.4 * k)}`, stroke: 'isle-light', width: 0.55 * k, round: true }));
    case 'wonder': return both((ex) => ({ d: circleD(ex, y, 1.05 * k), fill: 'isle-light' }));
    case 'doze': return both((ex) => ({ d: `M${n(ex - 0.8 * k)} ${n(y)} Q${n(ex)} ${n(y + 0.7 * k)} ${n(ex + 0.8 * k)} ${n(y)}`, stroke: 'isle-light', width: 0.5 * k, round: true }));
  }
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
// The Rose Bed with its path down, chapter 1 finished, chapter 2 next. Each take swaps the kit's stone for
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
type Mark = { x: number; y: number; n: number; look: StoneLook };
const designs: Record<string, (kit: Kit, x: number, y: number, look: StoneLook, marks: Mark[], k: number) => Shape[]> = {
  // Today: the small standing stone, as the game draws it, and the scene's lights.
  today: (kit, x, y, look) => [...lights(x, y, look, 15), ...plainStone.call(kit, x, y, 1, 15)],
  // A: a stone lantern, its window numbered; a finished chapter's window lit.
  lantern: (kit, x, y, look, marks, k) => {
    const [SL, SR] = kit.T.side;
    const L = 1.35, P = (a: number, b: number) => `${n(x + a * L)} ${n(y + b * L)}`;
    const win = look === 'lit' ? 'gold' : look === 'current' ? 'isle-glow-edge' : 'isle-plum';
    marks.push({ x: x - 3.5 * L, y: y - 21 * L, n: k + 1, look });
    return [
      ...lights(x, y, look, 27),
      kit.shadow(x, y, 10, 3.5),
      { d: `M${P(-3.5, -1.5)} L${P(0, 0)} L${P(0, -13)} L${P(-3.5, -14.5)} Z`, fill: SL, ...kit.st(0.8) },
      { d: `M${P(0, 0)} L${P(3.5, -1.5)} L${P(3.5, -14.5)} L${P(0, -13)} Z`, fill: SR, ...kit.st(0.8) },
      { d: `M${P(-7, -15.5)} L${P(0, -12)} L${P(0, -26)} L${P(-7, -29.5)} Z`, fill: SL, ...kit.st(0.8) },
      { d: `M${P(0, -12)} L${P(7, -15.5)} L${P(7, -29.5)} L${P(0, -26)} Z`, fill: SR, ...kit.st(0.8) },
      { d: `M${P(-5.8, -16.8)} L${P(-1.2, -14.5)} L${P(-1.2, -25)} L${P(-5.8, -27.3)} Z`, fill: win, opacity: look === 'current' ? 0.7 : 1 },
      { d: `M${P(1.2, -14.5)} L${P(5.8, -16.8)} L${P(5.8, -27.3)} L${P(1.2, -25)} Z`, fill: win, opacity: look === 'current' ? 0.5 : 0.85 },
      { d: `M${P(-9.5, -29)} L${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'world-rose-cap', ...kit.st(0.8) },
      { d: `M${P(0, -24.5)} L${P(9.5, -29)} L${P(0, -38)} Z`, fill: 'world-rose-cap-lo', opacity: 0.8 },
    ];
  },
  // B: a round stepping stone set in the lawn, numbered; gold when its chapter is done.
  step: (kit, x, y, look, marks, k) => {
    const top = look === 'lit' ? 'gold' : look === 'current' ? 'paper' : 'isle-plum';
    marks.push({ x, y: y - 1.5, n: k + 1, look });
    return [
      ...(look === 'lit' ? [{ glow: 'warm', cx: x, cy: y - 4, rx: 24, ry: 16, opacity: 0.95 } as Shape, { glow: 'mote', cx: x + 13, cy: y - 12, rx: 6, ry: 6 } as Shape, { d: circleD(x + 13, y - 12, 1.4), fill: 'isle-mote' } as Shape] : []),
      { d: ellipseD(x, y + 0.5, 11, 5.5), fill: kit.T.side[1], ...kit.st(0.8) },
      { d: ellipseD(x, y - 1.5, 11, 5.5), fill: top, ...kit.st(0.8) },
      ...(look === 'current' ? [{ d: ellipseD(x, y - 0.5, 15.5, 8), stroke: 'gold', width: 1.6, dash: [4, 3] } as Shape] : []),
    ];
  },
  // C: today's stone, taller, with a numbered seal over it.
  tag: (kit, x, y, look, marks, k) => {
    marks.push({ x, y: y - 31, n: k + 1, look });
    return [...lights(x, y, look, 22), ...plainStone.call(kit, x, y, 1.3, 20)];
  },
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
function bubble(kind: Symbol, x: number, y: number, b: number, style: 'bubble' | 'float'): Shape[] {
  if (kind === 'none') return [];
  if (style === 'float') return [{ glow: 'mote', cx: x + 10 * b, cy: y - 24 * b, rx: 9 * b, ry: 9 * b, opacity: 0.8 }, ...symbol(kind, x + 10 * b, y - 24 * b, 1.15 * b)];
  const cx = x + 10 * b, cy = y - 23 * b;
  return [
    { d: `M${n(cx - 6.2 * b)} ${n(cy + 3 * b)} L${n(x + 3.6 * b)} ${n(y - 12.5 * b)} L${n(cx - 2.2 * b)} ${n(cy + 6.4 * b)} Z`, fill: 'paper', stroke: 'world-rose-line', width: 0.8 * b, round: true },
    { d: circleD(cx, cy, 7.2 * b), fill: 'paper', stroke: 'world-rose-line', width: 0.8 * b },
    { d: `M${n(cx - 5.4 * b)} ${n(cy + 4.4 * b)} L${n(cx - 2.6 * b)} ${n(cy + 5.6 * b)}`, stroke: 'paper', width: 1.6 * b, round: true },
    ...symbol(kind, cx, cy, b),
  ];
}
export const EMOTES: readonly { id: string; face: Face; wave: boolean; sym: Symbol }[] = [
  { id: 'wave', face: 'smile', wave: true, sym: 'none' },
  { id: 'grin', face: 'grin', wave: false, sym: 'heart' },
  { id: 'wonder', face: 'wonder', wave: false, sym: 'bang' },
  { id: 'doze', face: 'doze', wave: false, sym: 'moon' },
  { id: 'today', face: 'smile', wave: false, sym: 'firefly' },
];
const color = (t: string): string => tokens.get(t) ?? (() => { throw new Error(`no token --ff-${t}`); })();
for (const e of EMOTES) {
  // Close up: Pip at 4x in a 120 x 120 frame.
  for (const style of ['bubble', 'float'] as const) {
    writeFileSync(join(OUT, `b11-${e.id}-${style}.svg`), toSvg([...pip(4, 46, 98, e.face, e.wave), ...bubble(e.sym, 46, 98, 2.6, style)], color, 120, 130));
  }
  // At the game's size, by the cottage door: the bubble at 1.6x so the symbol still reads.
  writeFileSync(join(OUT, `b11-${e.id}-home.svg`), toSvg([...drawIsland(resolveIsland(ROSE_BED_ISLAND, full)), ...pip(1, 186, 102, e.face, e.wave), ...bubble(e.sym, 186, 102, 1.6, 'bubble')], color, w, h));
}

console.log(`islands → ${OUT} (${w} × ${h})`);
