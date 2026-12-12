// Stand-in hero pieces for the worlds not designed yet (layout exploration, 2026-12-12). Reference
// only: each world's own design round draws its hero properly. In the kit's manner: lit from the
// upper left, a soft outline, flat fills.
import type { Shape } from '../../apps/game/src/view/island/paint.ts';
import { circleD, ellipseD, n, polyD, rectD } from '../../apps/game/src/view/island/paint.ts';
import type { Kit } from '../../apps/game/src/view/island/props.ts';

type Fn = (k: Kit, x: number, y: number, s: number) => Shape[];
const glow = (kind: string, cx: number, cy: number, rx: number, ry: number, opacity: number): Shape =>
  ({ glow: kind, cx, cy, rx, ry, opacity }) as unknown as Shape;

/** A block standing on (x, y): its lit left face, shaded right face and top, `w` wide, `h` tall, `d` deep. */
function block(k: Kit, x: number, y: number, w: number, h: number, lit: string, shade: string, top: string): Shape[] {
  const st = k.st(1);
  const hw = w / 2, hd = w / 4;
  return [
    { d: polyD([[x - hw, y - hd], [x, y], [x, y - h], [x - hw, y - hd - h]]), fill: lit, ...st },
    { d: polyD([[x, y], [x + hw, y - hd], [x + hw, y - hd - h], [x, y - h]]), fill: shade, ...st },
    { d: polyD([[x - hw, y - hd - h], [x, y - h], [x + hw, y - hd - h], [x, y - 2 * hd - h]]), fill: top, ...st },
  ];
}

/** Moon Meadow: a tall moonstone, pale and faceted, catching the light. */
export const moonstone: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const P = (a: number, b: number): [number, number] => [x + S(a), y + S(b)];
  return [
    glow('mote', x, y - S(34), S(34), S(40), 0.5),
    k.shadow(x, y, S(14), S(5)),
    { d: polyD([P(-10, 0), P(-12, -30), P(-4, -62), P(2, -58), P(0, 2)]), fill: k.T.path, ...st },
    { d: polyD([P(0, 2), P(2, -58), P(9, -40), P(10, -2)]), fill: k.T.bloom[1], ...st },
    { d: polyD([P(-7, -12), P(-9, -30), P(-4, -50)]), stroke: 'isle-light', width: 1.2 * s, round: true },
  ];
};

/** Lantern Walk: a slim stone tower, its lantern room glowing under a little roof. */
export const lanternTower: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const [lit, shade] = k.T.side;
  return [
    glow('warm', x, y - S(58), S(40), S(30), 0.7),
    k.shadow(x, y, S(16), S(6)),
    ...block(k, x, y, S(22), S(44), lit, shade, k.T.path),
    ...block(k, x, y - S(44), S(18), S(16), 'isle-glow', 'isle-glow-edge', k.T.path),
    { d: polyD([[x - S(13), y - S(64)], [x, y - S(82)], [x + S(13), y - S(64)], [x, y - S(58)]]), fill: k.T.bloom[1], ...k.st(1.1) },
    { d: rectD(x - S(7), y - S(28), S(5), S(9)), fill: 'isle-glow-edge', ...k.st(0.8) },
  ];
};

/** Koi Pond: a round fountain standing in the pool, water rising from its bowl. */
export const fountain: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1);
  return [
    { d: ellipseD(x, y, S(22), S(10)), fill: k.T.path, ...st },
    { d: ellipseD(x, y - S(1), S(18), S(8)), fill: k.T.water },
    { d: rectD(x - S(3.5), y - S(26), S(7), S(26)), fill: k.T.side[0], ...st },
    { d: ellipseD(x, y - S(26), S(11), S(4.5)), fill: k.T.path, ...st },
    { d: ellipseD(x, y - S(26.5), S(8.5), S(3.2)), fill: k.T.water },
    { d: `M${n(x)} ${n(y - S(27))} Q${n(x - S(2))} ${n(y - S(42))} ${n(x - S(9))} ${n(y - S(30))} M${n(x)} ${n(y - S(27))} Q${n(x + S(2))} ${n(y - S(42))} ${n(x + S(9))} ${n(y - S(30))} M${n(x)} ${n(y - S(27))} V${n(y - S(44))}`, stroke: 'isle-light', width: 1.6 * s, round: true },
  ];
};

/** Stone Bridge: a ruin arch, two columns under a broken lintel. */
export const ruinArch: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const [lit, shade] = k.T.side;
  return [
    k.shadow(x, y, S(26), S(9)),
    ...block(k, x - S(14), y - S(6), S(10), S(48), lit, shade, k.T.path),
    ...block(k, x + S(14), y + S(6), S(10), S(40), lit, shade, k.T.path),
    { d: polyD([[x - S(22), y - S(60)], [x + S(12), y - S(43)], [x + S(18), y - S(46)], [x + S(16), y - S(50)], [x - S(18), y - S(68)]]), fill: lit, ...k.st(1.1) },
    { d: `M${n(x - S(19))} ${n(y - S(56))} Q${n(x)} ${n(y - S(38))} ${n(x + S(9))} ${n(y - S(36))}`, stroke: k.T.arch, width: 2 * s, round: true },
  ];
};

/** Old Greenhouse: a glasshouse with a pitched roof, its panes faintly lit. */
export const greenhouse: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const P = (a: number, b: number): [number, number] => [x + S(a), y + S(b)];
  const out: Shape[] = [glow('warm', x, y - S(22), S(54), S(30), 0.45), k.shadow(x, y + S(2), S(34), S(12))];
  // Left (lit) wall, right wall, then the roof's two slopes.
  out.push({ d: polyD([P(-30, -14), P(0, 1), P(0, -23), P(-30, -38)]), fill: 'isle-light', opacity: 0.55, ...st });
  out.push({ d: polyD([P(0, 1), P(26, -12), P(26, -36), P(0, -23)]), fill: k.T.bloom[0], opacity: 0.6, ...st });
  out.push({ d: polyD([P(-30, -38), P(0, -23), P(13, -46), P(-17, -61)]), fill: 'isle-light', opacity: 0.75, ...st });
  out.push({ d: polyD([P(0, -23), P(26, -36), P(13, -46)]), fill: k.T.bloom[2], opacity: 0.75, ...st });
  for (const t of [0.25, 0.5, 0.75]) {
    out.push({ d: `M${n(x - S(30 - 30 * t))} ${n(y - S(14 - 15 * t))} v${n(-S(24))}`, stroke: k.T.line, width: 0.7 });
    out.push({ d: `M${n(x + S(26 * t))} ${n(y + S(1 - 13 * t))} v${n(-S(24))}`, stroke: k.T.line, width: 0.7 });
  }
  for (const [a, b] of [[-20, -18], [12, -14]] as const) out.push({ d: circleD(x + S(a), y + S(b), S(4)), fill: k.T.leaf[0], ...k.st(0.7) });
  return out;
};

/** A pair of tall columns (Stone Bridge's signature). */
export const column: Fn = (k, x, y, s) => block(k, x, y, 9 * s, 34 * s, k.T.side[0], k.T.side[1], k.T.path);
