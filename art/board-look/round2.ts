// Board look, round 2: today's board, shapes untouched, with only its colours moved toward the island
// home. Each take is a panel that overrides the game's own tokens; readPalette(panel) reads them.
import '../../apps/game/src/fonts.css';
import '../../apps/game/src/theme.css';
import { readPalette } from '../../apps/game/src/view/theme.ts';
import type { Css } from '../../apps/game/src/view/art/pieces.ts';
import { drawBush, drawDarkTile, drawFlyBody, drawFlyGlow, drawFlyShadow, drawFlyWing, drawLitTile, drawRose, drawXMark } from '../../apps/game/src/view/art/pieces.ts';
import { dotPositions, pieceLayout, ROSE_SLOTS, roseVariants, SPORE_SLOTS, UNIT } from '../../apps/game/src/view/art/geometry.ts';
import { drawMushroom, drawSporePuff } from '../../apps/game/src/view/art/mushroom.ts';
import { blockers, beams, flies, have, H, stateOf, W, xCell } from './garden.ts';

await document.fonts.load("30px 'Young Serif'");
await document.fonts.ready;
const dpr = window.devicePixelRatio || 1;

function board(c: Css, cell: number): HTMLCanvasElement {
  const gap = Math.round(cell * 0.07), pad = 4;
  const bw = W * cell + (W - 1) * gap, bh = H * cell + (H - 1) * gap;
  const el = document.createElement('canvas');
  el.width = Math.round((bw + 2 * pad) * dpr); el.height = Math.round((bh + 2 * pad) * dpr);
  el.style.width = `${bw + 2 * pad}px`; el.style.height = `${bh + 2 * pad}px`;
  const ctx = el.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const u = cell / UNIT;
  const at = (i: number): [number, number] => [pad + (i % W) * (cell + gap), pad + Math.floor(i / W) * (cell + gap)];
  const px = (x: number, y: number, fn: () => void) => { ctx.save(); ctx.translate(x, y); fn(); ctx.restore(); };
  const units = (x: number, y: number, fn: () => void) => { ctx.save(); ctx.translate(x, y); ctx.scale(u, u); fn(); ctx.restore(); };
  for (let i = 0; i < W * H; i++) {
    if (blockers.has(i)) continue;
    const [x, y] = at(i);
    px(x, y, () => (beams[i]! > 0 ? drawLitTile(ctx, c, cell, beams[i]! > 1) : drawDarkTile(ctx, c, cell)));
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const f of flies) px(...at(f), () => drawFlyGlow(ctx, c, cell, 'player'));
  ctx.restore();
  for (let i = 0; i < W * H; i++) {
    const [x, y] = at(i);
    const b = blockers.get(i);
    if (b) {
      const h = have(i, b.piece), st = stateOf(b.want, h), kind = st === 'over' ? 'wilted' : 'numbered';
      px(x, y, () => (b.piece === 'bush' ? drawBush(ctx, c, cell, kind) : drawMushroom(ctx, c, cell, st === 'over')));
      if (st === 'met') {
        const v = roseVariants(i);
        (b.piece === 'bush' ? ROSE_SLOTS : SPORE_SLOTS).forEach((s, k) => px(x + s.x * u, y + s.y * u, () => (b.piece === 'bush' ? drawRose : drawSporePuff)(ctx, c, s.size * u, v[k]!)));
      }
      const l = pieceLayout(b.piece, kind);
      units(x, y, () => {
        ctx.font = "400 30px 'Young Serif'"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = st === 'over' ? c.warn : st === 'met' ? c.gold : c.paper;
        ctx.fillText(String(b.want), 42, l.numberY);
        dotPositions(Math.max(b.want, h), l.dotsY).forEach((d, k) => {
          ctx.beginPath();
          if (k < h) { ctx.arc(d.x, d.y, 3.6, 0, 2 * Math.PI); ctx.fillStyle = k < b.want ? c.gold : c.warn; ctx.fill(); ctx.strokeStyle = c.sumi; ctx.lineWidth = 1; ctx.stroke(); }
          else { ctx.arc(d.x, d.y, 3.4, 0, 2 * Math.PI); ctx.strokeStyle = c.paper; ctx.lineWidth = 1.6; ctx.stroke(); }
        });
      });
    }
    if (flies.has(i)) px(x, y, () => { drawFlyShadow(ctx, c, cell); drawFlyWing(ctx, c, cell, 'left'); drawFlyWing(ctx, c, cell, 'right'); drawFlyBody(ctx, c, cell, 'player'); });
    if (i === xCell) px(x, y, () => drawXMark(ctx, c, cell));
  }
  return el;
}

/** WCAG contrast, as tests/contrast.test.ts measures it. */
function ratio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

const TAKES: [string, string, string][] = [
  ['today', 'A · Today', 'For reference: sumi ink, navy cards, forest moss, the game’s rose pinks.'],
  ['soft', 'B · Plum ink', 'The smallest step. Lines in the island’s soft plum outline instead of near-black sumi; the moss moved to the island’s sea-greens and the roses to its pinks. Cards and night unchanged.'],
  ['rose', 'C · The Rose Bed', 'B, plus the night and the cards from the Rose Bed island: violet dusk from its sky, the lit tile’s edge in its warm stone, the dark edge in its plinth. The board sits in the island’s own sky.'],
  ['glade', 'D · The Mushroom Glade', 'The same mapping from the Glade’s palette, to show each world tinting its own boards: teal night, teal-lined ink, lilac roses. The firefly’s gold never changes.'],
];
const app = document.getElementById('app')!;
app.insertAdjacentHTML('beforeend', '<h1>The board, round 2: the same board, the island’s colours</h1><p class="lede">Every shape, texture and the ink and wash are today’s; only the colours move. Same garden as round 1 (chapter 11’s first, mid-solve). Under each board, the contrast the number keeps on its bush (the ratchet asks for 3:1).</p>');
function row(cell: number, withText: boolean): void {
  const grid = document.createElement('div');
  grid.className = withText ? 'boards' : 'boards small';
  app.appendChild(grid);
  for (const [cls, title, text] of TAKES) {
    const box = document.createElement('div');
    box.className = `take ${cls}`;
    box.innerHTML = withText ? `<h3>${title}</h3><p>${text}</p>` : `<figcaption>${title}</figcaption>`;
    grid.appendChild(box);
    const c = readPalette(box).css;
    box.appendChild(board(c, cell));
    if (withText) {
      const r = (fg: string) => ratio(fg, c.moss).toFixed(1);
      box.insertAdjacentHTML('beforeend', `<p class="ratios">On the moss: paper ${r(c.paper)} · gold ${r(c.gold)} · warn on wilt ${ratio(c.warn, c.wilt).toFixed(1)}</p>`);
    }
  }
}
row(64, true);
app.insertAdjacentHTML('beforeend', '<h2>At 42 px</h2>');
row(42, false);
document.body.dataset.ready = '';
