import '../../../apps/game/src/fonts.css';
import '../../../apps/game/src/theme.css';
import { readPalette } from '../../../apps/game/src/view/theme.ts';
import { drawBush, drawDarkTile, drawFlyBody, drawFlyGlow, drawFlyShadow, drawFlyWing, drawLitTile } from '../../../apps/game/src/view/art/pieces.ts';
import { bushLayout, dotPositions, UNIT } from '../../../apps/game/src/view/art/geometry.ts';
import { DOTS_Y, drawMushroom, drawSideGlow, NUMBER_Y, readFungus } from './mushroom.ts';
import type { Glow, State, Take } from './mushroom.ts';
import { drawOverhead, OVERHEAD_LAYOUT, TILT_LAYOUT } from './overhead.ts';
import type { Overhead } from './overhead.ts';

type Tilted = 'above-tilt' | 'compass-tilt';
type AnyTake = Take | Overhead | Tilted;
const isOverhead = (t: AnyTake): t is Overhead => t === 'above' || t === 'compass';
const isTilted = (t: AnyTake): t is Tilted => t.endsWith('-tilt');

await document.fonts.load("30px 'Young Serif'");
await document.fonts.ready;
const pal = readPalette();
const c = pal.css;
const f = readFungus();
const dpr = window.devicePixelRatio || 1;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement('canvas');
  el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
  el.style.width = `${w}px`; el.style.height = `${h}px`;
  const ctx = el.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return [el, ctx];
}

/** Draw `fn` in unit space at (x, y), `cell` px wide. */
function at(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, fn: () => void): void {
  ctx.save(); ctx.translate(x, y); fn(); ctx.restore();
  void cell;
}
function units(ctx: CanvasRenderingContext2D, cell: number, fn: () => void): void {
  ctx.save(); ctx.scale(cell / UNIT, cell / UNIT); fn(); ctx.restore();
}

/** The number and dots, as the board writes them on a bush. */
function clue(ctx: CanvasRenderingContext2D, want: number, have: number, numberY: number, dotsY: number): void {
  const st = have > want ? 'over' : have === want ? 'met' : 'under';
  ctx.font = "400 30px 'Young Serif'";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = st === 'over' ? c.warn : st === 'met' ? c.gold : c.paper;
  ctx.fillText(String(want), 42, numberY);
  dotPositions(Math.max(want, have), dotsY).forEach((d, k) => {
    ctx.beginPath();
    if (k < have) {
      ctx.arc(d.x, d.y, 3.6, 0, 2 * Math.PI); ctx.fillStyle = k < want ? c.gold : c.warn; ctx.fill();
      ctx.strokeStyle = c.sumi; ctx.lineWidth = 1; ctx.stroke();
    } else {
      ctx.arc(d.x, d.y, 3.4, 0, 2 * Math.PI); ctx.strokeStyle = c.paper; ctx.lineWidth = 1.6; ctx.stroke();
    }
  });
}

const HAVE: Record<State, number> = { neutral: 1, happy: 2, over: 3 };

function mushroomTile(ctx: CanvasRenderingContext2D, cell: number, take: AnyTake, state: State, want = 2): void {
  drawDarkTile(ctx, c, cell);
  units(ctx, cell, () => {
    if (isTilted(take)) {
      const base = take === 'above-tilt' ? 'above' : 'compass';
      drawOverhead(ctx, c, f, base, state, 'tilt');
      const { numberY, dotsY } = TILT_LAYOUT[base];
      clue(ctx, want, HAVE[state], numberY + (state === 'over' ? 4 : 0), dotsY + (state === 'over' ? 5 : 0));
    } else if (isOverhead(take)) {
      drawOverhead(ctx, c, f, take, state);
      const { numberY, dotsY } = OVERHEAD_LAYOUT[take];
      clue(ctx, want, HAVE[state], numberY + (state === 'over' ? 3 : 0), dotsY + (state === 'over' ? 3 : 0));
    } else {
      drawMushroom(ctx, c, f, take, state);
      clue(ctx, want, HAVE[state], NUMBER_Y[take] + (state === 'over' ? 5 : 0), DOTS_Y);
    }
  });
}

function piece(cell: number, fn: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const [el, ctx] = canvas(cell, cell);
  fn(ctx);
  return el;
}

function bushTile(ctx: CanvasRenderingContext2D, cell: number): void {
  drawBush(ctx, c, cell, 'numbered');
  units(ctx, cell, () => clue(ctx, 2, 1, bushLayout('numbered').numberY, bushLayout('numbered').dotsY));
}

function fig(el: HTMLElement, caption: string): HTMLElement {
  const fg = document.createElement('figure');
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  fg.append(el, cap);
  return fg;
}

function el(tag: string, html: string): HTMLElement {
  const e = document.createElement(tag); e.innerHTML = html; return e;
}

const app = document.getElementById('app')!;
app.append(
  el('h1', 'The board mushroom: round 4, the pick'),
  el('p', 'Round 4 is Michael\'s pick, take C at the tiles\' angle, with more pale spots on the great cap, and a new too-many state: every cap shrivels where it stands, grey and creased, on a sagging stem, and the moss wilts. It is shown first in its three states, then on a board in each state. Earlier rounds follow for reference. Everything is drawn on the game\'s own dark card and lit tiles; the small rows are the real size on a 320 px phone (about 42 px a tile).'),
);
app.lastElementChild!.className = 'lede';

const TAKES: [AnyTake, string, string][] = [
  ['above-tilt', 'Round 4: take C at the tiles\' angle, spotted, shrivelling when too many', 'The cluster tipped toward you, each cap on a short stem with its shadow at its foot. The great cap now carries pale spots round its rim, clear of the number. Too many: every cap shrinks, greys and creases, its stem sags, and the moss turns olive, like the wilted bush.'],
  ['compass-tilt', 'Round 3, take D: the compass, at the tiles\' angle (both rounds 2 and 3 now shrivel when too many)', 'The compass tipped toward you: the great cap stands up off the card, with its four small caps on the counted sides.'],
  ['above', 'Round 2, take C: the cluster, straight down', 'The spec\'s cluster seen from overhead: the broad rust cap with faint growth rings carries the number; a lilac cone (streaks from its tip), a pink cap, the orange bolete and tiny caps round it, on a moss patch. Each cap casts a soft shadow. Too many: every cap shrivels (round 4).'],
  ['compass', 'Round 2, take D: the compass, straight down', 'One great spotted cap carries the number and its dots, with one small cap on each side, north, east, south and west, and none on the diagonals: the drawing itself says which four tiles it counts. Too many: every cap shrivels (round 4).'],
  ['cluster', 'Round 1, take A: the cluster, front facing', 'About eight mushrooms: a broad rust cap with gills and a frilled ring carries the number; a lilac cone and a little one behind on the left, a tall pink one behind on the right, a bolete in front on the right, tiny caps at the foot, moss.'],
  ['great', 'Round 1, take B: one great cap, front facing', 'One big rust dome with pale spots carries the number, with three tiny caps at its foot and moss. Fewer parts, so it reads faster at phone size; less of a cluster.'],
];
const STATES: [State, string][] = [['neutral', 'Wanting: 2, has 1'], ['happy', 'Happy: 2 of 2'], ['over', 'Too many: 3 for 2']];

for (const [take, title, blurb] of TAKES) {
  const box = el('div', `<h3>${title}</h3><p>${blurb}</p>`);
  box.className = 'take';
  const row = document.createElement('div'); row.className = 'row';
  row.append(fig(piece(150, (ctx) => bushTile(ctx, 150)), 'The bush, for scale'));
  for (const [st, label] of STATES) row.append(fig(piece(150, (ctx) => mushroomTile(ctx, 150, take, st)), label));
  const small = document.createElement('div'); small.className = 'small';
  small.append(piece(42, (ctx) => bushTile(ctx, 42)));
  for (const [st] of STATES) small.append(piece(42, (ctx) => mushroomTile(ctx, 42, take, st)));
  row.append(fig(small, 'Real size at 320 px'));
  box.append(row);
  app.append(box);
}

{
  const box = el('div', '<h3>Round 4 on a board</h3><p>The first mushroom garden with spore drifts on (wanting 2, has 1), the drifts rising off the mushroom\'s own cap, then happy (2 of 2) and too many (3 for 2) as play would show them, without the glow. A bush sits in the top row for scale.</p>');
  box.className = 'take';
  const row = document.createElement('div'); row.className = 'row';
  row.append(
    fig(board(58, 'spores', 'above-tilt', true), 'Wanting, spore drifts on'),
    fig(board(58, null, 'above-tilt', true, 'happy'), 'Happy'),
    fig(board(58, null, 'above-tilt', true, 'over'), 'Too many'),
    fig(board(40, 'spores', 'above-tilt', true), 'Real size'),
  );
  box.append(row);
  app.append(box);
}

// The counting glow, on a 5 × 5 garden: the mushroom in the middle wants 2; one firefly on its right.
const GLOWS: [Glow, string, string][] = [
  ['wash', 'Glow 1: a lilac wash', 'The four side tiles take a soft spore-lilac wash from the mushroom\'s side, with a dotted spore rim. Quietest; reads as "these tiles belong to it".'],
  ['spores', 'Glow 2: spore drifts', 'A soft plume of spores drifts off the mushroom\'s own cap like a breath of smoke, widening and fading across each side tile. Points the way, so the four directions read even without colour.'],
  ['threads', 'Glow 3: mycelium threads', 'Pale threads cross the gap and root into each side tile, as if the mushroom\'s roots reach them.'],
];
function board(cell: number, glow: Glow | null, take: AnyTake, withBush = false, state: State = 'neutral'): HTMLCanvasElement {
  const gap = Math.max(2, Math.round(cell * 0.06)), n = 5, size = n * cell + (n - 1) * gap;
  const [cv, ctx] = canvas(size, size);
  const fly = [2, 3];
  const lit = (r: number, col: number) => (r === 2 && col >= 3) || col === 3
    || (state !== 'neutral' && ((r === 2 && col <= 1) || col === 0))
    || (state === 'over' && ((r === 0 && col !== 1) || (col === 2 && r <= 1)));
  const side = (r: number, col: number) => Math.abs(r - 2) + Math.abs(col - 2) === 1;
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    at(ctx, col * (cell + gap), r * (cell + gap), cell, () => {
      if (r === 2 && col === 2) { mushroomTile(ctx, cell, take, state); return; }
      if (withBush && r === 0 && col === 1) { bushTile(ctx, cell); return; }
      if (lit(r, col)) drawLitTile(ctx, c, cell, r === 2 && col === 3); else drawDarkTile(ctx, c, cell);
    });
  }
  // The counting glow is an overlay over every tile, so a drift can start on the mushroom itself.
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (!glow || !side(r, col)) continue;
    const dir = r < 2 ? 0 : col > 2 ? 1 : r > 2 ? 2 : 3;
    at(ctx, col * (cell + gap), r * (cell + gap), cell, () => units(ctx, cell, () => drawSideGlow(ctx, c, f, glow, dir, (gap / cell) * UNIT)));
  }
  // The number and dots sit above the glow, as the board's clue layer does.
  if (glow && isTilted(take)) {
    const { numberY, dotsY } = TILT_LAYOUT[take === 'above-tilt' ? 'above' : 'compass'];
    at(ctx, 2 * (cell + gap), 2 * (cell + gap), cell, () => units(ctx, cell, () => clue(ctx, 2, HAVE[state], numberY, dotsY)));
  }
  const extra = state === 'neutral' ? [] : state === 'happy' ? [[2, 0]] : [[2, 0], [0, 2]];
  for (const [r, col] of [fly, ...extra] as [number, number][]) {
    at(ctx, col * (cell + gap), r * (cell + gap), cell, () => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawFlyGlow(ctx, c, cell, 'player'); ctx.restore();
      drawFlyShadow(ctx, c, cell); drawFlyWing(ctx, c, cell, 'left'); drawFlyWing(ctx, c, cell, 'right'); drawFlyBody(ctx, c, cell, 'player');
    });
  }
  return cv;
}

app.append(el('h2', 'The counting glow: three takes'));
app.append(el('p', 'Shown on the first mushroom garden and whenever a hint\'s reason names a mushroom. Only the four side tiles glow: the diagonals stay plain, which is the whole lesson. The left of each pair is enlarged; the right is the real size at 320 px.'));
app.lastElementChild!.className = 'lede';
app.append(el('h3', 'Spore drifts, with a bush beside the mushroom: straight down (round 2) and at the tiles\' angle (round 3)'));
const mixed = document.createElement('div'); mixed.className = 'boards four';
for (const [take, title] of [['above', 'Take C, straight down'], ['above-tilt', 'Take C, tiles\' angle'], ['compass', 'Take D, straight down'], ['compass-tilt', 'Take D, tiles\' angle']] as const) {
  const box = el('div', `<h3>${title}</h3>`);
  box.className = 'take';
  const row = document.createElement('div'); row.className = 'row';
  row.append(board(54, 'spores', take, true), board(40, 'spores', take, true));
  box.append(row);
  mixed.append(box);
}
app.append(mixed);
for (const [take, label] of [['above-tilt', 'Every glow with take C, at the tiles\' angle'], ['compass-tilt', 'Every glow with take D, at the tiles\' angle']] as const) {
  app.append(el('h3', label));
  const grid = document.createElement('div'); grid.className = 'boards';
  for (const [glow, title, blurb] of GLOWS) {
    const box = el('div', `<h3>${title}</h3><p>${blurb}</p>`);
    box.className = 'take';
    const row = document.createElement('div'); row.className = 'row';
    row.append(board(54, glow, take), board(40, glow, take));
    box.append(row);
    grid.append(box);
  }
  app.append(grid);
}
document.body.dataset.ready = '1';
