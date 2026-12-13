// The UI-critique mocks (reference only): one section per question in
// docs/plans/2026-12-12-ui-critique.md, each screenshotted alone by shoot.mjs.
import '../../apps/game/src/fonts.css';
import '../../apps/game/src/theme.css';
import { readPalette } from '../../apps/game/src/view/theme.ts';
import type { Css } from '../../apps/game/src/view/art/pieces.ts';
import { drawBush, drawDarkTile, drawFlyBody, drawFlyGlow, drawFlyShadow, drawFlyWing, drawLitTile, drawRose, drawXMark } from '../../apps/game/src/view/art/pieces.ts';
import { dotPositions, pieceLayout, ROSE_SLOTS, roseVariants, SPORE_SLOTS, UNIT } from '../../apps/game/src/view/art/geometry.ts';
import { drawMushroom, drawSporePuff } from '../../apps/game/src/view/art/mushroom.ts';
import { blockers, beams, flies, have, H, stateOf, W, xCell } from '../board-look/garden.ts';

await document.fonts.load("30px 'Young Serif'");
await document.fonts.load("700 16px 'Figtree'");
await document.fonts.ready;
const dpr = window.devicePixelRatio || 1;
const app = document.getElementById('app')!;
const root = getComputedStyle(document.documentElement);
const tok = (t: string) => root.getPropertyValue(`--ff-${t}`).trim();

function section(id: string, title: string, lede: string): HTMLElement {
  const s = document.createElement('section');
  s.className = 'q'; s.id = id;
  s.innerHTML = `<h1>${title}</h1><p class="lede">${lede}</p>`;
  app.appendChild(s);
  return s;
}
function row(parent: HTMLElement): HTMLElement {
  const r = document.createElement('div');
  r.className = 'row'; parent.appendChild(r);
  return r;
}
function fig(parent: HTMLElement, content: HTMLElement | string, title: string, note: string): HTMLElement {
  const f = document.createElement('figure');
  if (typeof content === 'string') f.innerHTML = content; else f.appendChild(content);
  f.insertAdjacentHTML('beforeend', `<figcaption><b>${title}</b><br>${note}</figcaption>`);
  parent.appendChild(f);
  return f;
}
const img = (src: string, width: number) => `<img class="shot" src="${src}" style="width:${width}px">`;

/** WCAG contrast, as tests/contrast.test.ts measures it. */
function ratio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

// ---------- Q2 ----------
{
  const s = section('q2', 'Q2 · The selected segment in Settings', 'Both takes also draw the sheet’s lines in the island’s plum instead of near-black (E1). Pick one.');
  const r = row(s);
  fig(r, img('./out/q2-today.png', 300), 'Today', 'Near-black fill, paper text.');
  fig(r, img('./out/q2-plum.png', 300), 'A · Plum fill', `Paper text on plum: ${ratio(tok('paper'), '#3b2745').toFixed(1)}:1. Same shape as today, softer.`);
  fig(r, img('./out/q2-gold.png', 300), 'B · Gold pill', `Plum text on gold: ${ratio('#3b2745', tok('gold')).toFixed(1)}:1. A raised pill inside the track; the firefly’s gold means “on”.`);
}

// ---------- Q3 ----------
{
  const s = section('q3', 'Q3 · The running number', '“Chapter 2 · Garden 3” at the title’s size wraps at 360 px, so every take keeps “Garden 3” big and moves the chapter to a small line. The top bar loses “3 of 10” in A and B. Chapter 2’s third garden, 360 px wide. The small line pushes the board down about 14 px: the real change keeps the board where it is.');
  const r = row(s);
  fig(r, img('./out/q3-today.png', 300), 'Today', '“Garden 13” big; “3 of 10” in the top bar.');
  fig(r, img('./out/q3-under.png', 300), 'A · Under the title', '“CHAPTER 2 · NO. 13” in small capitals. Quietest.');
  fig(r, img('./out/q3-tag.png', 300), 'B · A seal tag', 'The number as a small seal beside the title, like the chapter card’s seal.');
  fig(r, img('./out/q3-topbar.png', 300), 'C · In the top bar', '“No. 13” where “3 of 10” is today; the title says the chapter.');
}

// ---------- Q4 ----------
const sky = `linear-gradient(${tok('world-rose-sky-top')}, ${tok('world-rose-sky-mid')} 55%, ${tok('world-rose-sky-low')})`;
function phone(island: string, top: number, over: string): HTMLElement {
  const p = document.createElement('div');
  p.className = 'phone';
  p.innerHTML = `<div class="sky" style="background:${sky}"></div><img class="island" src="${island}" style="top:${top}px">${over}`;
  return p;
}
const WM = `position:absolute;left:0;right:0;text-align:center;color:${tok('paper')};font-family:'Young Serif',serif;`;
const wordmarks: [string, string, string][] = [
  ['A · Set by hand', 'Young Serif, “Firefly” small above a big “Garden”, a soft glow behind.',
    `<div style="${WM}top:54px;text-shadow:0 0 24px #ffe7a066"><div style="font-size:24px;letter-spacing:0.18em">FIREFLY</div><div style="font-size:56px;line-height:0.95">Garden</div></div>`],
  ['B · A firefly for a dot', 'One line; the i’s dot is a lit firefly that drifts off as the intro starts.',
    `<div style="${WM}top:70px;font-size:40px;white-space:nowrap">F<span style="position:relative">ı<span style="position:absolute;left:50%;top:0.02em;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:${tok('glow')};box-shadow:0 0 10px 4px ${tok('gold')}aa,0 0 26px 10px ${tok('gold')}44"></span></span>refly Garden</div>`],
  ['C · The paper seal', 'The name on a paper card, as the chapter card is, stamped with the seal.',
    `<div style="position:absolute;left:50%;top:60px;transform:translateX(-50%) rotate(-2deg);padding:12px 20px 14px;background:${tok('paper')};border:2px solid #3b2745;border-radius:12px;box-shadow:0 6px 0 #0003;text-align:center;font-family:'Young Serif',serif;color:#3b2745;white-space:nowrap"><div style="font-size:30px;line-height:1">Firefly Garden</div><div style="position:absolute;right:-12px;top:-22px;width:44px;height:44px;border-radius:8px;transform:rotate(9deg);background:${tok('seal')};color:${tok('on-seal')};display:grid;place-items:center;font:700 13px/1 Figtree,sans-serif;letter-spacing:0.05em">F·G</div></div>`],
];
{
  const s = section('q4', 'Q4 · The game’s name (the intro and the home)', 'Each on the first frame of the intro: the Rose Bed in full bloom, drawn by the game’s own island renderer. Below, the intro’s two ends with take A.');
  const r = row(s);
  for (const [t, n, mark] of wordmarks) fig(r, phone('./out/rose-full.svg', 190, mark), t, n);
  s.insertAdjacentHTML('beforeend', '<p class="lede" style="margin-top:22px">The intro: about 2 s in bloom with the name, a 1.5 s fade to the bare island, then Pip’s card. A tap skips to the end.</p>');
  const r2 = row(s);
  fig(r2, phone('./out/rose-full.svg', 190, wordmarks[0]![2]), 'First frame', 'Full bloom, the name.');
  const card = `<div style="position:absolute;left:14px;right:14px;top:22px;padding:14px 16px;border-radius:16px;background:${tok('paper')};color:${tok('sumi')};font-family:Figtree,sans-serif;border:2px solid #3b2745"><div style="font:400 22px 'Young Serif',serif">Hello, I’m Pip!</div><div style="font-size:14px;margin:4px 0 10px">The garden’s gone dark. Shall we light it?</div><div style="background:${tok('seal')};color:${tok('on-seal')};border-radius:12px;padding:11px;text-align:center;font-weight:700">Light the first garden</div></div>`;
  fig(r2, phone('./out/rose-bare.svg', 190, card), 'Last frame', 'The bare, dark island; Pip’s card arrives. This is today’s home.');
}

// ---------- Q6 ----------
function board(c: Css, cell: number, lit: boolean): HTMLCanvasElement {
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
    if (lit) {
      // E3: light from the upper left, as on the island's blocks: a lit rim left and top, a shade right.
      const r = cell * 0.08, lw = Math.max(1.5, cell * 0.035);
      ctx.save(); ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.strokeStyle = beams[i]! > 0 ? '#ffffffaa' : '#ffffff40';
      ctx.beginPath(); ctx.moveTo(x + lw, y + cell - r); ctx.lineTo(x + lw, y + r); ctx.quadraticCurveTo(x + lw, y + lw, x + r, y + lw); ctx.lineTo(x + cell * 0.7, y + lw); ctx.stroke();
      ctx.strokeStyle = `${c.sumi}55`;
      ctx.beginPath(); ctx.moveTo(x + cell - lw, y + r); ctx.lineTo(x + cell - lw, y + cell - r); ctx.stroke();
      ctx.restore();
    }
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

/** A phone-sized scene: the Rose Bed's sky with stars, the board on a stepped slab of the island's stone. */
function slabScene(c: Css, blurIsland: boolean): HTMLElement {
  const Wp = 300, Hp = 650, cell = 50;
  const p = document.createElement('div');
  p.className = 'phone';
  p.style.background = sky;
  if (blurIsland) p.insertAdjacentHTML('beforeend', `<img src="./out/rose-full.svg" style="position:absolute;left:-60px;top:330px;width:420px;filter:blur(7px);opacity:0.45">`);
  const cv = document.createElement('canvas');
  cv.width = Wp * dpr; cv.height = Hp * dpr;
  cv.style.cssText = `position:absolute;inset:0;width:${Wp}px;height:${Hp}px`;
  const g = cv.getContext('2d')!; g.scale(dpr, dpr);
  // Stars, seeded.
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 46; k++) {
    const x = rnd() * Wp, y = rnd() * 250, r = rnd() < 0.15 ? 1.6 : 0.9;
    g.globalAlpha = 0.35 + rnd() * 0.5; g.fillStyle = tok('isle-mote'); g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
  }
  g.globalAlpha = 1;
  const b = board(c, cell, true);
  const bw = parseFloat(b.style.width), bh = parseFloat(b.style.height);
  const bx = (Wp - bw) / 2, by = 150;
  // The slab: a lawn rim, the stone face (lit 62% / shade 38%, light from the upper left), plinth steps.
  const line = tok('world-rose-line'), rim = 10, x0 = bx - rim, y0 = by - rim, w0 = bw + 2 * rim, h0 = bh + 2 * rim;
  g.lineWidth = 2; g.strokeStyle = line; g.lineJoin = 'round';
  const face = 22;
  const block = (x: number, y: number, w: number, h: number, lit: string, shade: string) => {
    g.fillStyle = lit; g.fillRect(x, y, w * 0.62, h); g.fillStyle = shade; g.fillRect(x + w * 0.62, y, w * 0.38, h); g.strokeRect(x, y, w, h);
  };
  const steps = [1, 2, 3, 4].map((k) => [tok(`world-rose-plinth-${k}`), tok(`world-rose-plinth-${k}-lo`)] as const);
  steps.forEach(([lit, shade], k) => block(x0 + (k + 1) * 9, y0 + h0 + face + k * 13, w0 - 2 * (k + 1) * 9, 13, lit, shade));
  block(x0, y0 + h0, w0, face, tok('world-rose-side'), tok('world-rose-side-lo'));
  g.fillStyle = tok('world-rose-grass'); g.beginPath(); g.roundRect(x0, y0, w0, h0, 6); g.fill(); g.stroke();
  g.strokeStyle = '#ffffff55'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 + 3, y0 + h0 - 2); g.lineTo(x0 + 3, y0 + 3); g.lineTo(x0 + w0 - 6, y0 + 3); g.stroke();
  p.appendChild(cv);
  b.style.cssText += `;position:absolute;left:${bx}px;top:${by}px`;
  p.appendChild(b);
  return p;
}
{
  const s = section('q6', 'Q6 · Round 3: the board on an island slab (E3, E4)', 'Proposal only: this reopens the 12 Dec pick (ink and wash, no island under the board). The tiles keep today’s ink and wash and the lit paper; the Rose Bed’s board colours. The status card and buttons are left out. Change nothing unless B or C clearly wins.');
  const r = row(s);
  fig(r, img('./out/today-garden.png', 300), 'Today', 'For reference: a real garden on today’s night with hills and motes.');
  const probe = document.createElement('div');
  probe.dataset.boardWorld = 'rose'; document.body.appendChild(probe);
  const c = readPalette(probe).css;
  const plain = document.createElement('div');
  plain.className = 'phone'; plain.style.background = `linear-gradient(${c.nightDeep}, ${c.dusk})`;
  const bb = board(c, 50, true); bb.style.cssText += ';position:absolute;left:18px;top:150px'; plain.appendChild(bb);
  fig(r, plain, 'A · Lit from the upper left (E3)', 'Today’s board, each tile with a lit rim on its left and top and a shade on its right, as the island’s blocks are lit. No slab.');
  fig(r, slabScene(c, false), 'B · On a slab', 'A, on a lawn and stone slab with the island’s plinth steps, under the Rose Bed’s sky and stars. The hills and motes go.');
  fig(r, slabScene(c, true), 'C · With the island behind', 'B on a tall phone: the Rose Bed blurred low behind the slab, so the garden is on the island you are growing.');
}

// ---------- Q8 ----------
{
  const s = section('q8', 'Q8 and E7 · One red', `Recommended: the button keeps the seal red (paper on it ${ratio(tok('on-seal'), tok('seal')).toFixed(1)}:1); the cottage’s cap moves toward it. Paper on today’s cap pink would be ${ratio(tok('on-seal'), tok('isle-cap')).toFixed(1)}:1, below the 4.5:1 rule, so the button can’t take the cap’s colour.`);
  const r = row(s);
  const crop = (src: string) => `<div style="width:240px;height:200px;overflow:hidden;border-radius:10px;position:relative;background:${sky}"><img src="${src}" style="position:absolute;width:840px;left:-300px;top:-60px"></div>`;
  fig(r, crop('./out/cap-today.svg'), 'Cap today', `#e2777f, a pink. Beside the button’s red it reads as a second red.`);
  fig(r, crop('./out/cap-toward.svg'), 'Cap toward the seal (recommended)', '#d65a58: still the island’s soft, lit colour, but plainly the same red family as the button.');
  fig(r, crop('./out/cap-seal.svg'), 'Cap at the seal', '#b8432c: one red exactly, but dark and heavy on the flat island.');
  const r2 = row(s);
  fig(r2, img('./out/e7-today.png', 300), 'Plant sheet today', 'Plant is green, a second primary colour.');
  fig(r2, img('./out/e7-seal.png', 300), 'E7 · Plant in seal red', 'Every primary action is the same red.');
}

// ---------- Q10 ----------
{
  const s = section('q10', 'Q10 · The home card, with Pip on show', 'The first-launch home after the intro. Today the card says “Hello, I’m Pip!” but Pip is a tiny firefly by the cottage door, nowhere near it, and the card is a centred block of text. Three ways to put Pip in the picture and give the card some life, with the original Pip designed for the painted home (28 Nov, `art/ui-critique/pip/`): ink head, petal wings, wildflower garland, paper-lantern belly. The island’s own tiny Pip would be redrawn after this one, in the island’s flat style.');
  const r = row(s);
  fig(r, img('./out/today-home.png', 300), 'Today', 'Pip is the small lantern at the door; the card is three centred lines.');
  const plum = '#3b2745', paper = tok('paper'), sumi = tok('sumi'), quiet = tok('sumi-quiet');
  const button = `<div style="position:absolute;left:14px;right:14px;bottom:18px;padding:11px;border-radius:14px;background:${tok('seal')};color:${tok('on-seal')};text-align:center;font:700 17px/1.2 Figtree,sans-serif;border:2px solid ${plum}">Light the first garden<div style="font-size:12px;font-weight:600;opacity:.85">Easy · Chapter 1</div></div>`;
  const label = `font:700 11px/1 Figtree,sans-serif;letter-spacing:.12em;color:${quiet}`;
  const dots = (n: number) => `<span style="display:inline-flex;gap:3px;vertical-align:middle">${Array.from({ length: 10 }, (_, k) => `<i style="width:6px;height:6px;flex:none;border-radius:50%;border:1.5px solid ${quiet};${k < n ? `background:${tok('gold')}` : ''}"></i>`).join('')}</span>`;
  // A: the card is Pip's speech bubble, its tail on Pip, who is twice the size.
  const bubble = `<div style="position:absolute;left:14px;right:14px;top:70px;padding:12px 16px 14px;border-radius:18px;background:${paper};border:2px solid ${plum};color:${sumi};font-family:Figtree,sans-serif">
    <div style="${label}">THE ROSE BED · 0 OF 50 GLOW</div>
    <div style="font:400 22px/1.15 'Young Serif',serif;margin:6px 0 4px">Hello, I’m Pip!</div>
    <div style="font-size:14px">The garden’s gone dark. Shall we light it?</div>
    <svg width="26" height="30" style="position:absolute;left:112px;bottom:-29px" viewBox="0 0 26 30"><path d="M1 0 L25 0 L8 29 Z" fill="${paper}" stroke="${plum}" stroke-width="2"/><path d="M2 -2 L24 -2" stroke="${paper}" stroke-width="4"/></svg></div>
    <div style="position:absolute;left:14px;top:22px;${label};color:${paper};opacity:.8">CHAPTERS ›</div>`;
  const hover = `<img src="./out/pip-smile.png" style="position:absolute;left:81px;top:205px;width:100px">`;
  fig(r, phone('./out/rose-bare-nopip.svg', 190, hover + bubble + button), 'A · Pip speaks', 'The card becomes Pip’s speech bubble, its tail on Pip, who hovers by the cottage door. The place and the glow count shrink to one small line.');
  // B: Pip's portrait in the card, and the glow count as ten fireflies (one per 5 gardens).
  const card = `<div style="position:absolute;left:12px;right:12px;top:66px;display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:18px;background:${paper};border:2px solid ${plum};color:${sumi};font-family:Figtree,sans-serif">
    <div style="flex:none;width:72px;height:72px;border-radius:50%;background:${sky};border:2px solid ${plum};overflow:hidden;position:relative"><img src="./out/pip-smile.png" style="position:absolute;width:170px;left:-49px;top:-52px"></div>
    <div style="flex:1;min-width:0"><div style="${label}">THE ROSE BED</div><div style="font:400 20px/1.15 'Young Serif',serif;margin:4px 0 3px">Hello, I’m Pip!</div><div style="font-size:13px;line-height:1.3">The garden’s gone dark. Shall we light it?</div>
    <div style="margin-top:8px">${dots(0)}</div><div style="margin-top:5px;font-size:12px;font-weight:700;display:flex"><span>0 of 50 glow</span><u style="margin-left:auto">Chapters</u></div></div></div>`;
  fig(r, phone('./out/rose-bare-nopip.svg', 190, card + button), 'B · Pip in the card', 'Pip’s portrait in a round night window, the words beside it, the glow count as a row of fireflies that fill as gardens glow.');
  // C: Pip up close, no card until the first tap.
  const close = `<div style="position:absolute;left:50%;top:22px;transform:translateX(-50%);padding:6px 16px;border-radius:10px;background:${paper};border:2px solid ${plum};font:400 18px/1 'Young Serif',serif;color:${sumi};white-space:nowrap">The Rose Bed</div>
    <img src="./out/pip-happy.png" style="position:absolute;left:-36px;bottom:66px;width:200px">
    <div style="position:absolute;left:118px;right:12px;bottom:128px;padding:10px 12px;border-radius:16px 16px 16px 4px;background:${paper};border:2px solid ${plum};color:${sumi};font-family:Figtree,sans-serif"><div style="font:400 18px/1.15 'Young Serif',serif;margin-bottom:3px">Hello, I’m Pip!</div><div style="font-size:13px;line-height:1.3">The garden’s gone dark. Shall we light it?</div></div>`;
  fig(r, phone('./out/rose-bare-nopip.svg', 150, close + button), 'C · Pip up close', 'On first launch Pip flies to the front and says hello beside the button; the name is a small banner. Later visits use A or B.');
}

// ---------- B7 ----------
{
  const s = section('b7', 'B7 · Chapter stones you can see', 'The Rose Bed at 360 px, as screen 24 shows it: chapter 1 finished, chapter 2 next, 3 to 5 still dark. The path is down. Today’s stones are small pink markers with no number; each take makes them bigger, numbered and lit as chapters finish. The numbers are set in Young Serif over the drawing, as the stones are buttons over the canvas today.');
  const r = row(s);
  const SCALE = 520 / 420;
  const ink = '#3b2745';
  const numeral: Record<string, (m: { x: number; y: number; n: number; look: string }) => string> = {
    today: () => '',
    lantern: (m) => `<b style="position:absolute;left:${m.x * SCALE - 20}px;top:${m.y * SCALE - 30}px;width:40px;text-align:center;font:400 13px/60px 'Young Serif',serif;transform:skewY(26.6deg);color:${m.look === 'dark' ? tok('paper') : ink};opacity:${m.look === 'dark' ? 0.75 : 1}">${m.n}</b>`,
    step: (m) => `<b style="position:absolute;left:${m.x * SCALE - 20}px;top:${m.y * SCALE - 8}px;width:40px;text-align:center;font:400 13px/16px 'Young Serif',serif;color:${m.look === 'dark' ? tok('paper') : ink}">${m.n}</b>`,
    tag: (m) => `<b style="position:absolute;left:${m.x * SCALE - 10}px;top:${m.y * SCALE - 10}px;width:20px;height:20px;box-sizing:border-box;border-radius:50%;text-align:center;font:400 12px/18px 'Young Serif',serif;border:1.5px solid ${ink};background:${m.look === 'lit' ? tok('gold') : m.look === 'current' ? tok('paper') : '#5a4560'};color:${m.look === 'dark' ? tok('paper') : ink};${m.look === 'current' ? `box-shadow:0 0 0 2px ${tok('gold')}` : m.look === 'lit' ? `box-shadow:0 0 10px 3px ${tok('gold')}99` : ''}">${m.n}</b>`,
  };
  const takes: [string, string, string][] = [
    ['today', 'Today', 'Small standing stones, no numbers. The finished one has a warm glow and a firefly, the next a dashed gold ring; at 360 px they read as fence posts.'],
    ['lantern', 'A · Stone lanterns', 'Each stone is a garden lantern; its window carries the chapter’s number, and a finished chapter’s window is lit. The light means “done” with no new symbol.'],
    ['step', 'B · Stepping stones', 'Round stones set in the lawn, numbered like the dots in the nav: gold when done, paper and a gold ring for the next, plum ahead. Flattest and clearest; least of a landmark.'],
    ['tag', 'C · Today’s stone with a seal', 'Today’s stone a third taller, a small numbered seal over it in the nav’s colours. The smallest change to the art.'],
  ];
  for (const [id, title, note] of takes) {
    const marks = (await (await fetch(`./out/b7-${id}.json`).catch(() => null))?.json().catch(() => []) ?? []) as { x: number; y: number; n: number; look: string }[];
    const p = document.createElement('div');
    p.className = 'phone'; p.style.width = '360px'; p.style.height = '400px';
    p.innerHTML = `<div class="sky" style="background:${sky}"></div><div style="position:absolute;left:-80px;top:-45px;width:520px;height:582px"><img src="./out/b7-${id}.svg" style="position:absolute;inset:0;width:520px">${marks.map(numeral[id]!).join('')}</div>`;
    fig(r, p, title, note);
  }
}

// ---------- B11 ----------
{
  const s = section('b11', 'B11 · Pip’s emotes', 'Pip never speaks (Q11): a face and, now and then, a symbol over Pip, never words. Drawn flat in the island’s style from today’s small Pip. Top: close up, a symbol in a paper bubble (A) or floating on its own glow (B). Each picture is also that emote’s reduced-motion still: with motion on, Pip bobs, the wing waves and the bubble pops in, then fades after about 3 s; with motion off the still shows for the same time. Bottom: at the game’s size by the cottage door, with A’s bubble at 1.6 times. At this size Pip’s face can’t be seen; only the bubble carries the emote, which is why A is recommended.');
  const emotes: [string, string, string][] = [
    ['wave', 'Arrival · waves', 'One wing up, a smile. No symbol: the movement is the hello.'],
    ['grin', 'Chapter glows · grins', 'Happy eyes and a heart.'],
    ['wonder', 'New island · wonder', 'Wide eyes and a “!”.'],
    ['doze', 'Long absence · dozing', 'Eyes shut, antennae down, a moon. Wakes to the wave on the first tap.'],
    ['today', 'Today’s garden · a firefly', 'Points at the daily garden: a firefly in the bubble while today’s is still dark.'],
  ];
  for (const style of ['bubble', 'float'] as const) {
    s.insertAdjacentHTML('beforeend', `<p class="lede" style="margin-top:14px"><b>${style === 'bubble' ? 'A · In a paper bubble' : 'B · Floating, no bubble'}</b></p>`);
    const r = row(s);
    for (const [id, title, note] of emotes) fig(r, `<div style="width:220px;height:238px;border-radius:12px;background:${sky};overflow:hidden"><img src="./out/b11-${id}-${style}.svg" style="width:220px"></div>`, title, style === 'bubble' ? note : '');
  }
  s.insertAdjacentHTML('beforeend', '<p class="lede" style="margin-top:14px"><b>At the game’s size</b> (A, the cottage door at 360 px)</p>');
  const r = row(s);
  const crop = (id: string) => `<div style="width:220px;height:150px;overflow:hidden;border-radius:12px;position:relative;background:${sky}"><img src="./out/b11-${id}-home.svg" style="position:absolute;width:400px;left:-${186 * (400 / 420) - 110}px;top:-${102 * (400 / 420) - 85}px"></div>`;
  for (const [id, title] of emotes) fig(r, crop(id), title, '');
}

document.body.dataset.ready = '';
