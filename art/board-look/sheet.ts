// Board look, round 1: one garden (c11's first, bushes and mushrooms) drawn five ways, from today's
// ink and wash to the island home's flat colour, never isometric. Plus the bush beside the mushroom.
import '../../apps/game/src/fonts.css';
import '../../apps/game/src/theme.css';
import { readPalette } from '../../apps/game/src/view/theme.ts';
import { drawBush, drawDarkTile, drawFlyBody, drawFlyGlow, drawFlyShadow, drawFlyWing, drawLitTile, drawRose, drawXMark, warnBorder } from '../../apps/game/src/view/art/pieces.ts';
import { dotPositions, pieceLayout, ROSE_SLOTS, roseVariants, SPORE_SLOTS, UNIT } from '../../apps/game/src/view/art/geometry.ts';
import { drawMushroom, drawSporePuff } from '../../apps/game/src/view/art/mushroom.ts';
import { drawBlock, drawFlatBush, drawFlatFly, drawFlatMushroom, drawInkBush, FLAT_LAYOUT, INK_BUSH_LAYOUT, INK_ROSE_SLOTS, readMock } from './takes.ts';
import type { Mock, State } from './takes.ts';

await document.fonts.load("30px 'Young Serif'");
await document.fonts.ready;
const c = readPalette().css;
const m: Mock = readMock();
const dpr = window.devicePixelRatio || 1;

// ---------- The garden: c11-open-3, mid-solve, with every state on it ----------
const W = 5, H = 5;
type Piece = 'bush' | 'mushroom';
const blockers = new Map<number, { piece: Piece; want: number }>();
for (const [r, col, n] of [[3, 2, 2], [1, 3, 3], [3, 4, 1], [3, 0, 1], [1, 0, 2]] as const) blockers.set(r * W + col, { piece: 'bush', want: n });
for (const [r, col, n] of [[2, 3, 2], [0, 4, 2], [0, 1, 2]] as const) blockers.set(r * W + col, { piece: 'mushroom', want: n });
const flies = new Set([[0, 0], [1, 1], [2, 2], [3, 3], [2, 4], [0, 3]].map(([r, col]) => r! * W + col!));
const beams = new Array<number>(W * H).fill(0);
for (const f of flies) {
  beams[f]! += 1;
  for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    let r = Math.floor(f / W) + dr, col = (f % W) + dc;
    while (r >= 0 && r < H && col >= 0 && col < W && !blockers.has(r * W + col)) { beams[r * W + col]! += 1; r += dr; col += dc; }
  }
}
function have(i: number, piece: Piece): number {
  const r = Math.floor(i / W), col = i % W;
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((dr === 0 && dc === 0) || (piece === 'mushroom' && dr !== 0 && dc !== 0)) continue;
    const rr = r + dr, cc = col + dc;
    if (rr >= 0 && rr < H && cc >= 0 && cc < W && flies.has(rr * W + cc)) n++;
  }
  return n;
}
const stateOf = (want: number, h: number): State => (h > want ? 'over' : h === want ? 'met' : 'under');
const xCell = [...Array(W * H).keys()].find((i) => !blockers.has(i) && beams[i] === 0);

// ---------- Drawing helpers ----------
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement('canvas');
  el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
  el.style.width = `${w}px`; el.style.height = `${h}px`;
  const ctx = el.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return [el, ctx];
}
/** Run `fn` in unit space for a tile at (x, y), `cell` px wide. */
function tile(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, fn: () => void): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(cell / UNIT, cell / UNIT); fn(); ctx.restore();
}
/** The game's own drawers take a cell size in px: run them at (x, y). */
function px(ctx: CanvasRenderingContext2D, x: number, y: number, fn: () => void): void {
  ctx.save(); ctx.translate(x, y); fn(); ctx.restore();
}
/** The number and dots, as the board writes them. */
function clue(ctx: CanvasRenderingContext2D, want: number, h: number, numberY: number, dotsY: number): void {
  const st = stateOf(want, h);
  ctx.font = "400 30px 'Young Serif'";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = st === 'over' ? c.warn : st === 'met' ? c.gold : c.paper;
  ctx.fillText(String(want), 42, numberY);
  dotPositions(Math.max(want, h), dotsY).forEach((d, k) => {
    ctx.beginPath();
    if (k < h) {
      ctx.arc(d.x, d.y, 3.6, 0, 2 * Math.PI); ctx.fillStyle = k < want ? c.gold : c.warn; ctx.fill();
      ctx.strokeStyle = c.sumi; ctx.lineWidth = 1; ctx.stroke();
    } else {
      ctx.arc(d.x, d.y, 3.4, 0, 2 * Math.PI); ctx.strokeStyle = c.paper; ctx.lineWidth = 1.6; ctx.stroke();
    }
  });
}
function blooms(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, i: number, piece: Piece, slots: readonly { x: number; y: number; size: number }[]): void {
  const variants = roseVariants(i), u = cell / UNIT;
  slots.forEach((s, k) => px(ctx, x + s.x * u, y + s.y * u, () => (piece === 'bush' ? drawRose : drawSporePuff)(ctx, c, s.size * u, variants[k]!)));
}
function inkFly(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  px(ctx, x, y, () => { drawFlyShadow(ctx, c, cell); drawFlyWing(ctx, c, cell, 'left'); drawFlyWing(ctx, c, cell, 'right'); drawFlyBody(ctx, c, cell, 'player'); });
}
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; px(ctx, x, y, () => drawFlyGlow(ctx, c, cell, 'player')); ctx.restore();
}

type Take = 'today' | 'ink-bush' | 'blocks' | 'slab' | 'island';

/** One board, `cell` px tiles. Returns a canvas sized for the take (the island ones carry a plinth). */
function board(take: Take, cell: number): HTMLCanvasElement {
  const gap = take === 'slab' ? 0 : Math.round(cell * 0.07);
  const u = cell / UNIT;
  const frame = take === 'slab' || take === 'island' ? Math.round(cell * 0.32) : 0;
  const bw = W * cell + (W - 1) * gap, bh = H * cell + (H - 1) * gap;
  const plinth = take === 'slab' || take === 'island' ? Math.round(cell * 0.75) : 0;
  const ox = frame + 4, oy = frame + 4 + (take === 'island' ? Math.round(cell * 0.8) : 0);
  const [el, ctx] = canvas(bw + 2 * frame + 8, bh + 2 * frame + plinth + 8 + (take === 'island' ? Math.round(cell * 0.8) : 0));
  const at = (i: number): [number, number] => [ox + (i % W) * (cell + gap), oy + Math.floor(i / W) * (cell + gap)];

  if (take === 'slab' || take === 'island') ground(ctx, ox - frame, oy - frame, bw + 2 * frame, bh + 2 * frame, plinth, cell, take);
  // The tiles.
  for (let i = 0; i < W * H; i++) {
    const [x, y] = at(i);
    const lit = beams[i]! > 0 && !blockers.has(i);
    const checker = (Math.floor(i / W) + i) % 2 === 0;
    if (take === 'blocks') tile(ctx, x, y, cell, () => drawBlock(ctx, m, lit ? (checker ? m.lit : m.litAlt) : checker ? m.nightGrass : m.nightGrassAlt));
    else if (take === 'slab') {
      ctx.fillStyle = lit ? (checker ? m.lit : m.litAlt) : checker ? m.nightGrass : m.nightGrassAlt;
      ctx.fillRect(x, y, cell, cell);
    } else if (!blockers.has(i)) px(ctx, x, y, () => (lit ? drawLitTile(ctx, c, cell, beams[i]! > 1) : drawDarkTile(ctx, c, cell)));
  }
  if (take === 'slab') {
    // One calm surface: the outline goes round the lawn's edge only, never between tiles.
    ctx.strokeStyle = m.outline; ctx.lineWidth = 1.3 * u;
    ctx.strokeRect(ox, oy, bw, bh);
  }
  for (const f of flies) glow(ctx, ...at(f), cell);
  // The pieces, back to front.
  for (let i = 0; i < W * H; i++) {
    const [x, y] = at(i);
    const b = blockers.get(i);
    if (b) {
      const h = have(i, b.piece), st = stateOf(b.want, h);
      if (take === 'today' || take === 'island' || (take === 'ink-bush' && b.piece === 'mushroom')) {
        px(ctx, x, y, () => (b.piece === 'bush' ? drawBush(ctx, c, cell, st === 'over' ? 'wilted' : 'numbered') : drawMushroom(ctx, c, cell, st === 'over')));
        if (st === 'met') blooms(ctx, x, y, cell, i, b.piece, b.piece === 'bush' ? ROSE_SLOTS : SPORE_SLOTS);
        const l = pieceLayout(b.piece, st === 'over' ? 'wilted' : 'numbered');
        tile(ctx, x, y, cell, () => clue(ctx, b.want, h, l.numberY, l.dotsY));
      } else if (take === 'ink-bush') {
        tile(ctx, x, y, cell, () => drawInkBush(ctx, c, st));
        if (st === 'met') blooms(ctx, x, y, cell, i, 'bush', INK_ROSE_SLOTS);
        tile(ctx, x, y, cell, () => clue(ctx, b.want, h, INK_BUSH_LAYOUT[st].numberY, INK_BUSH_LAYOUT[st].dotsY));
      } else {
        tile(ctx, x, y, cell, () => {
          if (take === 'blocks') drawBlock(ctx, m, (Math.floor(i / W) + i) % 2 === 0 ? m.nightGrass : m.nightGrassAlt);
          (b.piece === 'bush' ? drawFlatBush : drawFlatMushroom)(ctx, m, st, take === 'slab');
          if (st === 'over') warnBorder(ctx, c);
          const l = FLAT_LAYOUT[b.piece];
          clue(ctx, b.want, h, l.numberY + (st === 'over' ? 4 : 0), l.dotsY);
        });
      }
    }
    if (flies.has(i)) {
      if (take === 'blocks' || take === 'slab') tile(ctx, x, y, cell, () => drawFlatFly(ctx, c, m));
      else inkFly(ctx, x, y, cell);
    }
    if (i === xCell) px(ctx, x, y, () => drawXMark(ctx, c, cell));
  }
  return el;
}

/**
 * The island under the board (takes D and E): a lawn a little wider than the board, its stone face,
 * three plinth steps narrowing below, and (E) two lamps at the back corners.
 */
function ground(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, plinth: number, cell: number, take: Take): void {
  const u = cell / UNIT, line = 1.3 * u;
  ctx.lineWidth = line; ctx.strokeStyle = m.outline;
  const face = plinth * 0.4;
  const steps = [[m.plinth1, m.plinth1Lo], [m.plinth2, m.plinth2Lo], [m.plinth3, m.plinth3Lo]] as const;
  steps.forEach(([lit, shade], k) => {
    const inset = (k + 1) * 7 * u, top = y + h + face + k * (plinth - face) / 3, sh = (plinth - face) / 3;
    ctx.fillStyle = lit; ctx.fillRect(x + inset, top, (w - 2 * inset) * 0.62, sh);
    ctx.fillStyle = shade; ctx.fillRect(x + inset + (w - 2 * inset) * 0.62, top, (w - 2 * inset) * 0.38, sh);
    ctx.strokeRect(x + inset, top, w - 2 * inset, sh);
  });
  ctx.fillStyle = m.stone; ctx.fillRect(x, y + h, w * 0.62, face);
  ctx.fillStyle = m.stoneLo; ctx.fillRect(x + w * 0.62, y + h, w * 0.38, face);
  // Two burrow windows in the face, as the island's terraces have.
  ctx.fillStyle = m.soil;
  for (const fx of [0.2, 0.78]) { ctx.beginPath(); ctx.roundRect(x + w * fx, y + h + face * 0.25, face * 0.45, face * 0.6, [face * 0.22, face * 0.22, 0, 0]); ctx.fill(); }
  ctx.strokeRect(x, y + h, w, face);
  ctx.fillStyle = m.grass; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffffff52'; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.moveTo(x + 2, y + h - 1); ctx.lineTo(x + w - 2, y + h - 1); ctx.stroke();
  ctx.strokeStyle = m.outline; ctx.lineWidth = line; ctx.strokeRect(x, y, w, h);
  if (take === 'island') {
    for (const lx of [x + cell * 0.14, x + w - cell * 0.14]) {
      const top = y - cell * 0.35;
      const g = ctx.createRadialGradient(lx, top, 0, lx, top, cell * 0.45);
      g.addColorStop(0, `${c.glow}aa`); g.addColorStop(1, `${c.glowSoft}00`);
      ctx.fillStyle = g; ctx.fillRect(lx - cell * 0.5, top - cell * 0.5, cell, cell);
      ctx.fillStyle = m.path; ctx.fillRect(lx - 1.2 * u * 2, top, 2.4 * u * 2, cell * 0.42);
      ctx.strokeRect(lx - 1.2 * u * 2, top, 2.4 * u * 2, cell * 0.42);
      ctx.beginPath(); ctx.arc(lx, top, 5 * u, 0, 2 * Math.PI); ctx.fillStyle = c.glow; ctx.fill(); ctx.stroke();
    }
  }
}

/** One blocker alone, for the bush row. */
function piece(draw: (ctx: CanvasRenderingContext2D) => void, cell: number): HTMLCanvasElement {
  const [el, ctx] = canvas(cell, cell);
  draw(ctx);
  return el;
}

// ---------- The sheet ----------
const app = document.getElementById('app')!;
const h = (tag: string, html: string, cls?: string) => { const e = document.createElement(tag); e.innerHTML = html; if (cls) e.className = cls; app.appendChild(e); return e; };
h('h1', 'The board, a little closer to the island home');
h('p', 'Round 1. One garden (chapter 11’s first: five bushes, three mushrooms), mid-solve, so every state shows: wanting, happy, too many, lit tiles, a crossing, an X. Nothing here is isometric: the board keeps its high three-quarter view. Open question 3 in garden-worlds.md asks exactly this.', 'lede');

const TAKES: [Take, string, string][] = [
  ['today', 'A · Today', 'Ink and wash on paper cards. For reference.'],
  ['ink-bush', 'B · Today, the bush rebuilt', 'The same ink, but the bush is built the way the mushroom is: round shrubs at the tiles’ angle, a dark sliver underneath, a shadow, back to front, the number on the great shrub. Too many: the shrubs go limp and olive where they stand.'],
  ['blocks', 'C · Flat blocks', 'Each tile is one of the island’s blocks: a flat top, a stone face, the soft plum outline, light from the upper left. Unlit is a night lawn, lit a warm lawn. Bushes and mushrooms stand in raised beds, drawn the island’s way.'],
  ['slab', 'D · One lawn', 'The board is a piece of island: one lawn with no gaps (the island never outlines between tiles of one height), tiles told apart by a checker, a stone face and plinth below. Beds are raised.'],
  ['island', 'E · Today’s tiles, on an island', 'The lightest touch: today’s board, unchanged, sitting on a small island lawn with the plinth and two lamps. The frame ties it to the home; the tiles stay ink.'],
];
const grid = h('div', '', 'boards');
for (const [take, title, text] of TAKES) {
  const box = document.createElement('div'); box.className = 'take';
  box.innerHTML = `<h3>${title}</h3><p>${text}</p>`;
  box.appendChild(board(take, 64));
  grid.appendChild(box);
}

h('h2', 'The bush beside the mushroom');
h('p', 'Today the bush is a flat mound with an ink line, drawn before we had a camera rule; the mushroom is a cluster at the tiles’ angle with a shadow and depth. Wanting, happy, too many, beside the mushroom in the same state.', 'lede');
const cell = 96;
const rows: [string, (s: State) => (ctx: CanvasRenderingContext2D) => void][] = [
  ['Today', (s) => (ctx) => { drawBush(ctx, c, cell, s === 'over' ? 'wilted' : 'numbered'); if (s === 'met') ROSE_SLOTS.forEach((r, k) => px(ctx, r.x * cell / UNIT, r.y * cell / UNIT, () => drawRose(ctx, c, r.size * cell / UNIT, k))); const l = pieceLayout('bush', s === 'over' ? 'wilted' : 'numbered'); tile(ctx, 0, 0, cell, () => clue(ctx, 2, { under: 1, met: 2, over: 3 }[s], l.numberY, l.dotsY)); }],
  ['B · rebuilt', (s) => (ctx) => { tile(ctx, 0, 0, cell, () => drawInkBush(ctx, c, s)); if (s === 'met') INK_ROSE_SLOTS.forEach((r, k) => px(ctx, r.x * cell / UNIT, r.y * cell / UNIT, () => drawRose(ctx, c, r.size * cell / UNIT, k))); tile(ctx, 0, 0, cell, () => clue(ctx, 2, { under: 1, met: 2, over: 3 }[s], INK_BUSH_LAYOUT[s].numberY, INK_BUSH_LAYOUT[s].dotsY)); }],
  ['Mushroom (A1)', (s) => (ctx) => { drawMushroom(ctx, c, cell, s === 'over'); if (s === 'met') SPORE_SLOTS.forEach((r, k) => px(ctx, r.x * cell / UNIT, r.y * cell / UNIT, () => drawSporePuff(ctx, c, r.size * cell / UNIT, k))); const l = pieceLayout('mushroom', s === 'over' ? 'wilted' : 'numbered'); tile(ctx, 0, 0, cell, () => clue(ctx, 2, { under: 1, met: 2, over: 3 }[s], l.numberY, l.dotsY)); }],
  ['C · flat bush', (s) => (ctx) => tile(ctx, 0, 0, cell, () => { drawBlock(ctx, m, m.nightGrass); drawFlatBush(ctx, m, s, false); if (s === 'over') warnBorder(ctx, c); clue(ctx, 2, { under: 1, met: 2, over: 3 }[s], FLAT_LAYOUT.bush.numberY + (s === 'over' ? 4 : 0), FLAT_LAYOUT.bush.dotsY); })],
  ['C · flat mushroom', (s) => (ctx) => tile(ctx, 0, 0, cell, () => { drawBlock(ctx, m, m.nightGrass); drawFlatMushroom(ctx, m, s, false); if (s === 'over') warnBorder(ctx, c); clue(ctx, 2, { under: 1, met: 2, over: 3 }[s], FLAT_LAYOUT.mushroom.numberY + (s === 'over' ? 4 : 0), FLAT_LAYOUT.mushroom.dotsY); })],
];
const table = h('div', '', 'pieces');
for (const [name, draw] of rows) {
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<span class="label">${name}</span>`;
  for (const s of ['under', 'met', 'over'] as const) {
    const fig = document.createElement('figure');
    fig.appendChild(piece(draw(s), cell));
    fig.insertAdjacentHTML('beforeend', `<figcaption>${{ under: 'wanting', met: 'happy', over: 'too many' }[s]}</figcaption>`);
    row.appendChild(fig);
  }
  table.appendChild(row);
}

h('h2', 'At 42 px (a 7×7 garden on a 320 px phone)');
const small = h('div', '', 'row small');
for (const [take, title] of TAKES) {
  const fig = document.createElement('figure');
  fig.appendChild(board(take, 42));
  fig.insertAdjacentHTML('beforeend', `<figcaption>${title}</figcaption>`);
  small.appendChild(fig);
}
document.body.dataset.ready = '';
