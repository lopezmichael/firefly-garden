// The Orchard's new pieces for the B2 mock (reference; slice C ports them to view/island/props.ts), in the kit's manner (lit upper left, soft outline).
import type { Shape } from '../../apps/game/src/view/island/paint.ts';
import { circleD, ellipseD, n, polyD, rectD } from '../../apps/game/src/view/island/paint.ts';
import type { Kit } from '../../apps/game/src/view/island/props.ts';

type Fn = (k: Kit, x: number, y: number, s: number) => Shape[];
const iso = (x: number, y: number, s: number) => (du: number, dv: number): [number, number] => [x + (du - dv) * 20 * s, y + (du + dv) * 10 * s];

/** The hero: a big old fruit tree with a swing (B1's option A). */
export const heroTree: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w);
  const S = (v: number) => v * s;
  const [c1, c2] = T.leaf;
  const out: Shape[] = [{ glow: 'warm', cx: x + S(20), cy: y - S(14), rx: S(40), ry: S(20), opacity: 0.35 }, kit.shadow(x, y, S(30), S(10))];
  out.push({ d: `M${n(x - S(7))} ${n(y)} Q${n(x - S(5))} ${n(y - S(18))} ${n(x - S(10))} ${n(y - S(34))} L${n(x - S(4))} ${n(y - S(36))} Q${n(x)} ${n(y - S(26))} ${n(x + S(4))} ${n(y - S(36))} L${n(x + S(10))} ${n(y - S(33))} Q${n(x + S(5))} ${n(y - S(18))} ${n(x + S(7))} ${n(y)} Z`, fill: T.side[1], ...st(1.1) });
  out.push({ d: `M${n(x - S(2))} ${n(y - S(4))} Q${n(x - S(1))} ${n(y - S(18))} ${n(x - S(6))} ${n(y - S(32))}`, stroke: T.side[0], width: 1.4 * s, opacity: 0.8 });
  out.push({ d: `M${n(x + S(6))} ${n(y - S(34))} Q${n(x + S(22))} ${n(y - S(38))} ${n(x + S(34))} ${n(y - S(33))}`, stroke: T.side[1], width: 4 * s, round: true });
  for (const dx of [24, 32]) out.push({ d: `M${n(x + S(dx))} ${n(y - S(35))} L${n(x + S(dx - 1))} ${n(y - S(9))}`, stroke: 'isle-rope', width: 0.9 });
  out.push({ d: rectD(x + S(21), y - S(10), S(13), S(2.6)), fill: 'isle-plank', ...st(0.7) });
  for (const [dx, dy, r] of [[-16, -48, 17], [16, -50, 18], [0, -62, 20]] as const) {
    const cx = x + S(dx), cy = y + S(dy), rr = S(r);
    out.push({ d: circleD(cx, cy, rr), fill: c2 });
    out.push({ d: `M${n(cx)} ${n(cy - rr)} A${n(rr)} ${n(rr)} 0 0 0 ${n(cx)} ${n(cy + rr)} A${n(rr * 0.55)} ${n(rr)} 0 0 1 ${n(cx)} ${n(cy - rr)} Z`, fill: c1 });
    out.push({ d: circleD(cx, cy, rr), ...st(1.1) });
  }
  for (const [dx, dy, k] of [[-22, -50, 0], [-8, -66, 1], [10, -58, 0], [22, -44, 2], [2, -46, 1], [-14, -38, 2], [16, -70, 0], [28, -56, 1]] as const) {
    out.push({ d: circleD(x + S(dx), y + S(dy), S(2.6)), fill: T.bloom[k], ...st(0.6) });
  }
  out.push({ d: `M${n(x - S(22))} ${n(y - S(4))} h${n(S(9))} l${n(-S(1.2))} ${n(S(5))} h${n(-S(6.6))} Z`, fill: 'isle-plank', ...st(0.7) });
  for (const dx of [-20, -17, -14.5]) out.push({ d: circleD(x + S(dx), y - S(5), S(1.8)), fill: T.bloom[0], ...st(0.5) });
  return out;
};

/** A fruit tree in the world's fruit: k picks the fruit colour (apples, pears, plums). */
export const fruitTree = (k: 0 | 1 | 2): Fn => (kit, x, y, s) => kit.sphereTree(x, y, s, k === 2 ? 'mock-plum' : kit.T.bloom[k]);

/** The windmill (a wonder): B1's option B, smaller. */
export const windmill: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const out: Shape[] = [{ glow: 'warm', cx: x, cy: y - S(12), rx: S(30), ry: S(18), opacity: 0.35 }, kit.shadow(x, y, S(15), S(5))];
  const body = `M${n(x - S(11))} ${n(y - S(2))} L${n(x - S(7))} ${n(y - S(46))} L${n(x + S(7))} ${n(y - S(46))} L${n(x + S(11))} ${n(y - S(2))} A${n(S(11))} ${n(S(4))} 0 0 1 ${n(x - S(11))} ${n(y - S(2))} Z`;
  out.push({ d: body, fill: 'isle-wall' });
  out.push({ d: `M${n(x + S(2))} ${n(y - S(46))} L${n(x + S(7))} ${n(y - S(46))} L${n(x + S(11))} ${n(y - S(2))} A${n(S(11))} ${n(S(4))} 0 0 1 ${n(x + S(3))} ${n(y + S(2))} Z`, fill: 'isle-wall-lo' });
  out.push({ d: body, ...st(1.1) });
  out.push({ d: `M${n(x - S(3.5))} ${n(y + S(1.6))} V${n(y - S(8))} A${n(S(3.5))} ${n(S(3.5))} 0 0 1 ${n(x + S(3.5))} ${n(y - S(8))} V${n(y + S(1.8))} Z`, fill: 'isle-glow-edge', ...st(0.9) });
  out.push({ d: circleD(x - S(1.5), y - S(28), S(2.6)), fill: 'isle-glow-edge', ...st(0.8) });
  out.push({ d: `M${n(x - S(10))} ${n(y - S(45))} L${n(x)} ${n(y - S(60))} L${n(x + S(10))} ${n(y - S(45))} Q${n(x)} ${n(y - S(41))} ${n(x - S(10))} ${n(y - S(45))} Z`, fill: T.bloom[2], ...st(1.1) });
  const hx = x + S(1), hy = y - S(48);
  for (const a of [0.35, 0.35 + Math.PI / 2, 0.35 + Math.PI, 0.35 + 1.5 * Math.PI]) {
    const ux = Math.cos(a), uy = Math.sin(a) * 0.9, px = -uy, py = ux;
    const p = (l: number, w: number): [number, number] => [hx + ux * S(l) + px * S(w), hy + uy * S(l) + py * S(w)];
    out.push({ d: polyD([p(6, -1), p(30, -1), p(30, 6), p(8, 6)]), fill: T.path, opacity: 0.95, ...st(0.8) });
    out.push({ d: `M${n(p(4, 0)[0])} ${n(p(4, 0)[1])} L${n(p(31, 0)[0])} ${n(p(31, 0)[1])}`, stroke: 'isle-plank-lo', width: 1.5 * s, round: true });
  }
  out.push({ d: circleD(hx, hy, S(2.4)), fill: 'isle-plank-lo', ...st(0.8) });
  return out;
};

/** The cider press (a wonder): a little timber press-house, its door glowing, barrels outside. */
export const ciderPress: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const P = (a: number, b: number) => `${n(x + S(a))} ${n(y + S(b))}`;
  const out: Shape[] = [{ glow: 'warm', cx: x, cy: y - S(10), rx: S(34), ry: S(20), opacity: 0.4 }, kit.shadow(x, y, S(20), S(7))];
  out.push({ d: `M${P(-17, -7)} L${P(0, 2)} L${P(0, -16)} L${P(-17, -25)} Z`, fill: T.bloom[2], ...st(1) });
  out.push({ d: `M${P(0, 2)} L${P(16, -6)} L${P(16, -24)} L${P(0, -16)} Z`, fill: T.arch, ...st(1) });
  out.push({ d: `M${P(-19, -24)} L${P(-9, -38)} L${P(9, -29)} L${P(0, -15)} Z`, fill: 'isle-plank', ...st(1) });
  out.push({ d: `M${P(0, -15)} L${P(9, -29)} L${P(18, -23)} L${P(16, -6)} L${P(16, -24)} Z`, fill: 'isle-plank-lo', ...st(1) });
  out.push({ d: `M${P(-12, -4)} L${P(-5, -1)} L${P(-5, -13)} L${P(-12, -17)} Z`, fill: 'isle-glow-edge', ...st(0.8) });
  out.push({ d: `M${P(6, -9)} L${P(11, -12)} L${P(11, -17)} L${P(6, -14)} Z`, fill: 'isle-glow-edge', ...st(0.7) });
  for (const [dx, dy] of [[-23, -1], [-19, 3]] as const) {
    out.push({ d: ellipseD(x + S(dx), y + S(dy) - S(4), S(3.4), S(4.6)), fill: 'isle-plank', ...st(0.8) });
    out.push({ d: `M${n(x + S(dx - 3.4))} ${n(y + S(dy) - S(4))} h${n(S(6.8))}`, stroke: 'isle-rope', width: 0.8 });
  }
  return out;
};

/** The old well: a round stone well under a little roof, with its bucket. */
export const well: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const out: Shape[] = [kit.shadow(x, y, S(13), S(5))];
  const ry = S(4.5), rx = S(10), top = y - S(10);
  out.push({ d: `M${n(x - rx)} ${n(top)} V${n(y)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(y)} V${n(top)} Z`, fill: T.path, ...st(1) });
  out.push({ d: `M${n(x + S(2))} ${n(top + ry)} V${n(y + ry)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(y)} V${n(top)} Z`, fill: T.kerb[1], opacity: 0.55 });
  for (const yy of [y - S(4), y - S(7.5)]) out.push({ d: `M${n(x - rx)} ${n(yy)} A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(yy)}`, stroke: T.line, width: 0.6, opacity: 0.6 });
  out.push({ d: ellipseD(x, top, rx, ry), fill: T.kerb[0], ...st(1) });
  out.push({ d: ellipseD(x, top + S(0.6), rx * 0.7, ry * 0.62), fill: T.water, ...st(0.6) });
  for (const dx of [-8.5, 8.5]) out.push({ d: rectD(x + S(dx) - S(1.2), y - S(30), S(2.4), S(20)), fill: 'isle-plank-lo', ...st(0.7) });
  out.push({ d: `M${n(x - S(13))} ${n(y - S(27))} L${n(x)} ${n(y - S(38))} L${n(x + S(13))} ${n(y - S(27))} Z`, fill: T.bloom[2], ...st(1) });
  out.push({ d: `M${n(x)} ${n(y - S(28))} V${n(y - S(18))}`, stroke: 'isle-rope', width: 0.8 });
  out.push({ d: `M${n(x - S(2.6))} ${n(y - S(18))} h${n(S(5.2))} l${n(-S(0.8))} ${n(S(4))} h${n(-S(3.6))} Z`, fill: 'isle-plank', ...st(0.6) });
  return out;
};

/** Beehives: two straw skeps on a low bench, a bee or two about. */
export const hives: Fn = (kit, x, y, s) => {
  const st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const out: Shape[] = [kit.shadow(x, y, S(15), S(5))];
  out.push({ d: polyD([[x - S(15), y - S(4)], [x + S(15), y - S(4)], [x + S(15), y - S(1)], [x - S(15), y - S(1)]]), fill: 'isle-plank-lo', ...st(0.7) });
  for (const dx of [-7, 7]) {
    const cx = x + S(dx), base = y - S(4);
    const body = `M${n(cx - S(7))} ${n(base)} Q${n(cx - S(8))} ${n(base - S(15))} ${n(cx)} ${n(base - S(16))} Q${n(cx + S(8))} ${n(base - S(15))} ${n(cx + S(7))} ${n(base)} Z`;
    out.push({ d: body, fill: 'isle-sunflower' });
    out.push({ d: `M${n(cx + S(1))} ${n(base - S(16))} Q${n(cx + S(8))} ${n(base - S(15))} ${n(cx + S(7))} ${n(base)} H${n(cx + S(1))} Z`, fill: 'isle-plank', opacity: 0.6 });
    for (const k of [4, 8, 12]) out.push({ d: `M${n(cx - S(7.4 - k * 0.2))} ${n(base - S(k))} Q${n(cx)} ${n(base - S(k - 1.6))} ${n(cx + S(7.4 - k * 0.2))} ${n(base - S(k))}`, stroke: kit.T.line, width: 0.6, opacity: 0.55 });
    out.push({ d: body, ...st(0.9) });
    out.push({ d: ellipseD(cx, base - S(2.6), S(1.8), S(1.4)), fill: 'isle-ink' });
  }
  for (const [dx, dy] of [[-12, -24], [10, -27]] as const) out.push({ d: circleD(x + S(dx), y + S(dy), S(1.3)), fill: 'isle-sunflower', ...st(0.5) });
  return out;
};

/** A scarecrow in a patched coat and a straw hat. */
export const scarecrow: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  return [
    kit.shadow(x, y, S(9), S(3)),
    { d: rectD(x - S(1.2), y - S(36), S(2.4), S(36)), fill: 'isle-plank-lo', ...st(0.7) },
    { d: rectD(x - S(13), y - S(29), S(26), S(2.2)), fill: 'isle-plank-lo', ...st(0.7) },
    { d: `M${n(x - S(8))} ${n(y - S(29))} L${n(x + S(8))} ${n(y - S(29))} L${n(x + S(6))} ${n(y - S(14))} L${n(x - S(6))} ${n(y - S(14))} Z`, fill: T.arch, ...st(0.9) },
    { d: rectD(x - S(4), y - S(24), S(4), S(4)), fill: T.bloom[1], ...st(0.5) },
    { d: circleD(x, y - S(34), S(4.6)), fill: 'isle-sunflower', ...st(0.9) },
    { d: `M${n(x - S(9))} ${n(y - S(37))} Q${n(x)} ${n(y - S(40))} ${n(x + S(9))} ${n(y - S(37))} L${n(x + S(4))} ${n(y - S(38))} L${n(x + S(2))} ${n(y - S(45))} L${n(x - S(3))} ${n(y - S(44))} L${n(x - S(4))} ${n(y - S(38))} Z`, fill: 'isle-plank', ...st(0.9) },
    { d: circleD(x - S(1.6), y - S(34), S(0.8)), fill: 'isle-ink' },
    { d: circleD(x + S(1.8), y - S(34), S(0.8)), fill: 'isle-ink' },
  ];
};

/** An apple cart: a box on two wheels, heaped with fruit. */
export const cart: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const p = iso(x, y, s);
  const out: Shape[] = [kit.shadow(x, y + S(1), S(15), S(5))];
  const top = (du: number, dv: number, z: number) => { const [a, b] = p(du, dv); return [a, b - S(z)] as [number, number]; };
  out.push({ d: polyD([top(-0.35, 0.2, 6), top(0.35, 0.2, 6), top(0.35, 0.2, 14), top(-0.35, 0.2, 14)]), fill: 'isle-plank', ...st(0.8) });
  out.push({ d: polyD([top(0.35, -0.2, 6), top(0.35, 0.2, 6), top(0.35, 0.2, 14), top(0.35, -0.2, 14)]), fill: 'isle-plank-lo', ...st(0.8) });
  for (const [du, dv, k] of [[-0.2, 0, 0], [0, -0.05, 2], [0.2, 0.05, 0], [-0.05, 0.12, 1], [0.12, -0.12, 2], [-0.18, -0.1, 1]] as const) {
    const [fx, fy] = top(du, dv, 16);
    out.push({ d: circleD(fx, fy, S(2.6)), fill: T.bloom[k], ...st(0.6) });
  }
  const [wx, wy] = top(-0.1, 0.2, 5);
  out.push({ d: circleD(wx, wy, S(5)), fill: 'isle-plank-lo', ...st(0.8) }, { d: circleD(wx, wy, S(1.2)), fill: T.line });
  const [hx, hy] = top(-0.35, -0.05, 10);
  out.push({ d: `M${n(hx)} ${n(hy)} L${n(hx - S(9))} ${n(hy + S(4))}`, stroke: 'isle-plank-lo', width: 1.6 * s, round: true });
  return out;
};

/** A grape arbor: two posts and a beam under a leafy roof, grapes hanging. */
export const arbor: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const [c1, c2] = T.leaf;
  const p = iso(x, y, s);
  const out: Shape[] = [kit.shadow(x, y, S(14), S(5))];
  const [ax, ay] = p(-0.32, 0.3), [bx, by] = p(0.3, -0.32);
  for (const [px, py] of [[ax, ay], [bx, by]] as const) out.push({ d: rectD(px - S(1.4), py - S(30), S(2.8), S(30)), fill: 'isle-plank', ...st(0.8) });
  out.push({ d: `M${n(ax - S(3))} ${n(ay - S(29))} L${n(bx + S(3))} ${n(by - S(29))}`, stroke: 'isle-plank-lo', width: 2.6 * s, round: true });
  const leaf = `M${n(ax - S(8))} ${n(ay - S(28))} Q${n(ax - S(6))} ${n(ay - S(42))} ${n((ax + bx) / 2)} ${n((ay + by) / 2 - S(42))} Q${n(bx + S(8))} ${n(by - S(42))} ${n(bx + S(8))} ${n(by - S(28))} Q${n((ax + bx) / 2)} ${n((ay + by) / 2 - S(24))} ${n(ax - S(8))} ${n(ay - S(28))} Z`;
  out.push({ d: leaf, fill: c2 }, { d: leaf, fill: c1, opacity: 0.5 }, { d: leaf, ...st(1) });
  for (const t of [0.2, 0.55, 0.85]) {
    const gx = ax + (bx - ax) * t, gy = ay + (by - ay) * t - S(26);
    for (const [dx, dy] of [[0, 0], [-1.8, -2.4], [1.8, -2.4], [0, -4.6]] as const) out.push({ d: circleD(gx + S(dx), gy - S(dy) + S(2), S(1.6)), fill: 'mock-plum', ...st(0.4) });
  }
  return out;
};

/** A picnic: a checked blanket on the grass, a basket and a pie. */
export const picnic: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const p = iso(x, y, s);
  const R = 0.34, out: Shape[] = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const u0 = -R + (2 * R * a) / 3, v0 = -R + (2 * R * b) / 3, d = (2 * R) / 3;
    out.push({ d: polyD([p(u0, v0), p(u0 + d, v0), p(u0 + d, v0 + d), p(u0, v0 + d)]), fill: (a + b) % 2 ? T.bloom[2] : T.path });
  }
  out.push({ d: polyD([p(-R, -R), p(R, -R), p(R, R), p(-R, R)]), ...st(0.8) });
  const [bx, by] = p(-0.12, -0.1);
  out.push({ d: `M${n(bx - S(6))} ${n(by - S(7))} L${n(bx + S(6))} ${n(by - S(7))} L${n(bx + S(5))} ${n(by)} L${n(bx - S(5))} ${n(by)} Z`, fill: 'isle-plank', ...st(0.8) });
  out.push({ d: `M${n(bx - S(5))} ${n(by - S(7))} Q${n(bx)} ${n(by - S(15))} ${n(bx + S(5))} ${n(by - S(7))}`, stroke: 'isle-plank-lo', width: 1.2 * s });
  const [px, py] = p(0.15, 0.12);
  out.push({ d: ellipseD(px, py - S(1.5), S(5), S(2.4)), fill: 'isle-sunflower', ...st(0.7) });
  out.push({ d: ellipseD(px, py - S(2.6), S(3.4), S(1.4)), fill: T.bloom[0] });
  return out;
};

/** A run of picket fence along a tile's front left edge. */
export const fence: Fn = (kit, x, y, s) => {
  const T = kit.T, st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const p = iso(x, y, s);
  const out: Shape[] = [];
  const [ax, ay] = p(-0.45, 0.4), [bx, by] = p(0.45, 0.4);
  for (const h of [6, 11]) out.push({ d: `M${n(ax)} ${n(ay - S(h))} L${n(bx)} ${n(by - S(h))}`, stroke: T.path, width: 1.8 * s, round: true }, { d: `M${n(ax)} ${n(ay - S(h))} L${n(bx)} ${n(by - S(h))}`, stroke: T.line, width: 0.5, opacity: 0.5 });
  for (let k = 0; k <= 5; k++) {
    const t = k / 5, fx = ax + (bx - ax) * t, fy = ay + (by - ay) * t;
    out.push({ d: `M${n(fx - S(1.6))} ${n(fy)} V${n(fy - S(13))} L${n(fx)} ${n(fy - S(15))} L${n(fx + S(1.6))} ${n(fy - S(13))} V${n(fy)} Z`, fill: T.path, ...st(0.6) });
  }
  return out;
};

/** The hedgehog at the burrow door: the Orchard's friend, peeking out. */
export const hedgehog: Fn = (kit, x, y, s) => {
  const st = (w = 1) => kit.st(w), S = (v: number) => v * s;
  const body = `M${n(x - S(7))} ${n(y)} Q${n(x - S(8))} ${n(y - S(9))} ${n(x)} ${n(y - S(9))} Q${n(x + S(6))} ${n(y - S(8))} ${n(x + S(8))} ${n(y - S(2))} L${n(x + S(11))} ${n(y - S(1))} Q${n(x + S(9))} ${n(y + S(1))} ${n(x + S(5))} ${n(y)} Z`;
  const out: Shape[] = [kit.shadow(x, y, S(9), S(2.6))];
  out.push({ d: body, fill: 'isle-plank-lo' });
  for (const [dx, dy] of [[-5, -6], [-2, -8], [1.5, -8.4], [4.5, -7], [-6, -3]] as const) out.push({ d: `M${n(x + S(dx))} ${n(y + S(dy))} l${n(-S(1.5))} ${n(-S(2.6))}`, stroke: kit.T.line, width: 0.7, opacity: 0.7 });
  out.push({ d: body, ...st(0.8) });
  out.push({ d: circleD(x + S(6), y - S(4.4), S(0.9)), fill: 'isle-ink' }, { d: circleD(x + S(11), y - S(1.2), S(1)), fill: 'isle-ink' });
  return out;
};

/** Harvest bunting: triangle flags strung between two trees (the lantern string's place). */
export function bunting(kit: Kit, x1: number, y1: number, x2: number, y2: number, sag = 12, count = 9): Shape[] {
  const T = kit.T;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
  const at = (t: number): [number, number] => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2];
  const out: Shape[] = [{ d: `M${n(x1)} ${n(y1)} Q${n(mx)} ${n(my)} ${n(x2)} ${n(y2)}`, stroke: 'isle-rope', width: 0.8 }];
  const cols = [T.bloom[0], T.path, T.bloom[1], 'isle-lantern-4', T.bloom[2]];
  for (let k = 0; k < count; k++) {
    const a = at((k + 0.25) / count), b = at((k + 0.75) / count);
    out.push({ d: polyD([a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6]]), fill: cols[k % cols.length]!, ...kit.st(0.5) });
  }
  return out;
}
