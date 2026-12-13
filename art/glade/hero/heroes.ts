// The Mushroom Glade's hero options (plan slice B1). Reference only: slice C ports the picked one to
// view/island/props.ts. In the kit's manner: lit from the upper left, a soft outline in the world's
// line colour, flat fills, and a teal glow (`glow: 'teal'`, added to the SVG by sheet.ts).
import type { Shape } from '../../../apps/game/src/view/island/paint.ts';
import { circleD, ellipseD, n } from '../../../apps/game/src/view/island/paint.ts';
import type { Kit } from '../../../apps/game/src/view/island/props.ts';

type Fn = (k: Kit, x: number, y: number, s: number) => Shape[];
/** A point `du`, `dv` tiles along i and j from (x, y): a tile is 40 x 20 at scale 1. */
const iso = (x: number, y: number) => (du: number, dv: number): [number, number] => [x + (du - dv) * 20, y + (du + dv) * 10];

/** Cap colours: teal or lilac, lit and shaded, its spots and the gills under it (mock values). */
const CAPS = {
  teal: { lit: 'mock-cap', lo: 'mock-cap-lo', spot: 'world-glade-bloom-3', gill: 'mock-gill' },
  lilac: { lit: 'world-glade-bloom-2', lo: 'mock-lilac-lo', spot: 'mock-lilac-spot', gill: 'mock-gill' },
} as const;
type Cap = keyof typeof CAPS;

interface Shroom {
  /** Stem height and cap radius, at scale 1. */
  readonly h: number;
  readonly r: number;
  readonly cap?: Cap;
  /** A lean of the stem's top, in units (+ right). */
  readonly lean?: number;
  /** A ring (annulus) on the stem; a glow under the cap. */
  readonly ring?: boolean;
  readonly glow?: number;
}

/**
 * One mushroom standing at (x, y): its stem (lit left), the gills' dark band under the rim, and a
 * domed cap with a lit left half and spots. The cap's rim is an ellipse, flattened by the tiles'
 * angle like the board mushroom's.
 */
export function mushroom(kit: Kit, x: number, y: number, s: number, m: Shroom): Shape[] {
  const S = (v: number) => v * s;
  const st = (w = 1) => kit.st(w);
  const c = CAPS[m.cap ?? 'teal'];
  const h = S(m.h), r = S(m.r), lean = S(m.lean ?? 0), sw = Math.max(S(2.4), r * 0.2);
  const tx = x + lean, ty = y - h;
  const out: Shape[] = [];
  if (m.glow) out.push({ glow: 'teal', cx: tx, cy: ty + S(6), rx: r * 2.1 * m.glow, ry: r * 1.4 * m.glow, opacity: 0.6 } as unknown as Shape);
  out.push(kit.shadow(x, y, r * 0.7, r * 0.25));
  // The stem: a gentle taper from a wide foot, curving to the lean.
  const stem = `M${n(x - sw * 1.25)} ${n(y)} Q${n(x - sw)} ${n(y - h * 0.5)} ${n(tx - sw * 0.8)} ${n(ty)} L${n(tx + sw * 0.8)} ${n(ty)} Q${n(x + sw)} ${n(y - h * 0.5)} ${n(x + sw * 1.25)} ${n(y)} A${n(sw * 1.25)} ${n(sw * 0.5)} 0 0 1 ${n(x - sw * 1.25)} ${n(y)} Z`;
  out.push({ d: stem, fill: 'isle-wall' });
  out.push({ d: `M${n(x + sw * 0.3)} ${n(y + sw * 0.5)} Q${n(x + sw * 0.4)} ${n(y - h * 0.5)} ${n(tx + sw * 0.2)} ${n(ty)} L${n(tx + sw * 0.8)} ${n(ty)} Q${n(x + sw)} ${n(y - h * 0.5)} ${n(x + sw * 1.25)} ${n(y)} Z`, fill: 'isle-wall-lo' });
  out.push({ d: stem, ...st() });
  if (m.ring) {
    const ry = y - h * 0.68, rx = x + lean * 0.68;
    out.push({ d: `M${n(rx - sw * 1.5)} ${n(ry)} Q${n(rx)} ${n(ry + sw * 1.6)} ${n(rx + sw * 1.5)} ${n(ry)} Q${n(rx)} ${n(ry + sw * 0.5)} ${n(rx - sw * 1.5)} ${n(ry)} Z`, fill: 'isle-wall', ...st(0.8) });
  }
  // The gills: a dark band under the rim, glowing at its middle.
  out.push({ d: ellipseD(tx, ty, r, r * 0.34), fill: c.gill, ...st(0.9) });
  out.push({ d: ellipseD(tx, ty + r * 0.05, r * 0.55, r * 0.16), fill: 'world-glade-bloom-1', opacity: 0.5 });
  // The cap: a dome over the rim's back half.
  const dome = `M${n(tx - r)} ${n(ty)} A${n(r)} ${n(r * 0.86)} 0 0 1 ${n(tx + r)} ${n(ty)} Q${n(tx)} ${n(ty - r * 0.22)} ${n(tx - r)} ${n(ty)} Z`;
  out.push({ d: dome, fill: c.lo });
  out.push({ d: `M${n(tx - r)} ${n(ty)} A${n(r)} ${n(r * 0.86)} 0 0 1 ${n(tx + r * 0.05)} ${n(ty - r * 0.86)} Q${n(tx - r * 0.3)} ${n(ty - r * 0.42)} ${n(tx - r * 0.12)} ${n(ty - r * 0.12)} Q${n(tx - r * 0.55)} ${n(ty - r * 0.1)} ${n(tx - r)} ${n(ty)} Z`, fill: c.lit });
  for (const [dx, dy, k] of [[-0.55, -0.32, 0.16], [-0.12, -0.6, 0.18], [0.38, -0.4, 0.14], [0.68, -0.14, 0.1], [-0.8, -0.1, 0.09], [0.08, -0.25, 0.11]] as const) {
    out.push({ d: ellipseD(tx + dx * r, ty + dy * r, k * r, k * r * 0.75), fill: c.spot });
  }
  out.push({ d: dome, ...st(r > S(14) ? 1.1 : 1) });
  return out;
}

/** A few tiny caps in a clump (the moss's company at a hero's foot). */
const clump = (kit: Kit, x: number, y: number, s: number): Shape[] => [
  ...mushroom(kit, x - 5 * s, y - 1 * s, s, { h: 5, r: 3.4, cap: 'lilac' }),
  ...mushroom(kit, x + 3 * s, y + 1 * s, s, { h: 7, r: 4.2 }),
];

/** Option A: one great glow-cap, tall over the terrace, its gills lighting the ground, small caps at its foot. */
export const greatCap: Fn = (kit, x, y, s) => [
  { glow: 'teal', cx: x, cy: y - 4 * s, rx: 58 * s, ry: 26 * s, opacity: 0.5 } as unknown as Shape,
  ...clump(kit, x - 18 * s, y - 6 * s, s),
  ...mushroom(kit, x, y, s, { h: 48, r: 32, ring: true, lean: -2, glow: 1 }),
  ...clump(kit, x + 20 * s, y + 4 * s, s),
];

/** Option B: a fairy ring of giants of every size round a mossy clearing, fireflies at its middle. */
export const ringOfGiants: Fn = (kit, x, y, s) => {
  const at = iso(x, y);
  // Round the ring back to front, so the front ones are drawn last.
  const ring: [number, number, Shroom][] = [
    [-0.9, -0.9, { h: 40, r: 19, glow: 0.8, lean: 2 }],
    [0.1, -1.15, { h: 30, r: 15, cap: 'lilac', glow: 0.7 }],
    [-1.15, 0.1, { h: 34, r: 17, glow: 0.7, lean: -2 }],
    [0.95, -0.35, { h: 22, r: 12, glow: 0.6, lean: 3 }],
    [-0.35, 0.95, { h: 24, r: 12, cap: 'lilac', glow: 0.6, lean: -3 }],
    [0.75, 0.75, { h: 14, r: 9, glow: 0.5 }],
  ];
  const out: Shape[] = [
    { glow: 'teal', cx: x, cy: y, rx: 54 * s, ry: 26 * s, opacity: 0.55 } as unknown as Shape,
    { d: ellipseD(x, y, 26 * s, 13 * s), fill: 'world-glade-bloom-1', opacity: 0.25 },
  ];
  for (const [du, dv, m] of ring) {
    const [px, py] = at(du * s, dv * s);
    out.push(...mushroom(kit, px, py, s, m));
  }
  for (const [dx, dy] of [[-6, -14], [7, -22], [1, -8]] as const) {
    out.push({ glow: 'mote', cx: x + dx * s, cy: y + dy * s, rx: 5 * s, ry: 5 * s, opacity: 0.9 } as unknown as Shape);
    out.push({ d: circleD(x + dx * s, y + dy * s, 1.3 * s), fill: 'isle-mote' });
  }
  return out;
};

/** Option C: one great cap arching up from a hollow log, the log's mouth glowing, brackets on its bark. */
export const capOverLog: Fn = (kit, x, y, s) => {
  const S = (v: number) => v * s;
  const st = (w = 1) => kit.st(w);
  const at = iso(x, y);
  // The log lies along j: its back end up-right, its open mouth down-left facing the path.
  const [bx, by] = at(0, -1.1 * s), [fx, fy] = at(0, 1.0 * s);
  const R = S(11);
  const lift = (p: [number, number]): [number, number] => [p[0], p[1] - R];
  const [b, f] = [lift([bx, by]), lift([fx, fy])];
  const out: Shape[] = [
    { glow: 'teal', cx: x - S(4), cy: y - S(6), rx: S(56), ry: S(28), opacity: 0.45 } as unknown as Shape,
    kit.shadow(x, y + S(2), S(34), S(11)),
    // The cap behind the log, its stem rising from the log's back.
    ...mushroom(kit, x + S(10), y - S(8), s, { h: 46, r: 30, ring: true, lean: -6, glow: 1 }),
  ];
  // The log's body: two rims joined by the tangents (the bark), lit along the top.
  const body = `M${n(b[0])} ${n(b[1] - R)} L${n(f[0])} ${n(f[1] - R)} L${n(f[0])} ${n(f[1] + R)} L${n(b[0])} ${n(b[1] + R)} Z`;
  out.push({ d: ellipseD(b[0], b[1], R * 0.62, R), fill: 'mock-bark-lo', ...st() });
  out.push({ d: body, fill: 'mock-bark' });
  out.push({ d: `M${n(b[0])} ${n(b[1] + R * 0.25)} L${n(f[0])} ${n(f[1] + R * 0.25)} L${n(f[0])} ${n(f[1] + R)} L${n(b[0])} ${n(b[1] + R)} Z`, fill: 'mock-bark-lo' });
  for (const k of [0.25, 0.5, 0.75]) {
    const px = b[0] + (f[0] - b[0]) * k, py = b[1] + (f[1] - b[1]) * k;
    out.push({ d: `M${n(px - S(2))} ${n(py - R * 0.8)} Q${n(px + S(1))} ${n(py)} ${n(px - S(1))} ${n(py + R * 0.7)}`, stroke: 'mock-bark-lo', width: 1 * s, round: true });
  }
  out.push({ d: `M${n(b[0])} ${n(b[1] - R)} L${n(f[0])} ${n(f[1] - R)} M${n(f[0])} ${n(f[1] + R)} L${n(b[0])} ${n(b[1] + R)}`, ...st(1.1) });
  // The mouth: a rim of pale wood round a glowing hollow.
  out.push({ d: ellipseD(f[0], f[1], R * 0.62, R), fill: 'isle-wall-lo', ...st(1.1) });
  out.push({ d: ellipseD(f[0] + S(0.4), f[1] + S(0.6), R * 0.44, R * 0.78), fill: 'world-glade-bloom-1', ...st(0.8) });
  out.push({ d: ellipseD(f[0] + S(0.4), f[1] + S(1.6), R * 0.26, R * 0.48), fill: 'world-glade-bloom-3' });
  // Bracket fungi on the bark.
  for (const [k, dy, cap] of [[0.38, -0.2, 'teal'], [0.62, 0.15, 'lilac']] as const) {
    const px = b[0] + (f[0] - b[0]) * k + S(5), py = b[1] + (f[1] - b[1]) * k + dy * R;
    out.push({ d: `M${n(px - S(5))} ${n(py)} A${n(S(5))} ${n(S(3))} 0 0 1 ${n(px + S(5))} ${n(py)} Q${n(px)} ${n(py + S(1.6))} ${n(px - S(5))} ${n(py)} Z`, fill: CAPS[cap].lit, ...st(0.8) });
  }
  out.push(...clump(kit, f[0] - S(12), f[1] + R + S(4), s));
  return out;
};

/** Option D: an old stump climbed by shelf fungi, glowing tier on tier, with a cap at its crown. */
export const shelfStump: Fn = (kit, x, y, s) => {
  const S = (v: number) => v * s;
  const st = (w = 1) => kit.st(w);
  const w = S(15), h = S(52);
  const out: Shape[] = [
    { glow: 'teal', cx: x, cy: y - S(26), rx: S(46), ry: S(40), opacity: 0.45 } as unknown as Shape,
    kit.shadow(x, y, S(24), S(8)),
  ];
  // Roots, then the trunk: lit left, shaded right, its top a jagged break.
  for (const [dx, k] of [[-1, 1], [1, 1], [-0.4, 0.6]] as const) {
    out.push({ d: `M${n(x + dx * w * 0.6)} ${n(y - S(8))} Q${n(x + dx * w * 1.3)} ${n(y - S(2))} ${n(x + dx * w * 1.6 * k)} ${n(y + S(4))} L${n(x + dx * w * 1.1)} ${n(y + S(2))} Z`, fill: 'mock-bark', ...st(0.9) });
  }
  const trunk = `M${n(x - w)} ${n(y)} L${n(x - w * 0.86)} ${n(y - h)} L${n(x - w * 0.4)} ${n(y - h - S(7))} L${n(x - w * 0.05)} ${n(y - h + S(1))} L${n(x + w * 0.35)} ${n(y - h - S(4))} L${n(x + w * 0.88)} ${n(y - h + S(2))} L${n(x + w)} ${n(y)} A${n(w)} ${n(S(5))} 0 0 1 ${n(x - w)} ${n(y)} Z`;
  out.push({ d: trunk, fill: 'mock-bark' });
  out.push({ d: `M${n(x + w * 0.2)} ${n(y + S(5))} L${n(x + w * 0.25)} ${n(y - h)} L${n(x + w * 0.35)} ${n(y - h - S(4))} L${n(x + w * 0.88)} ${n(y - h + S(2))} L${n(x + w)} ${n(y)} Z`, fill: 'mock-bark-lo' });
  for (const k of [-0.5, 0.05, 0.55]) out.push({ d: `M${n(x + k * w)} ${n(y - S(4))} Q${n(x + k * w + S(2))} ${n(y - h * 0.5)} ${n(x + k * w)} ${n(y - h * 0.9)}`, stroke: 'mock-bark-lo', width: 0.9 * s, round: true });
  out.push({ d: trunk, ...st(1.1) });
  // A lit hollow low in the trunk.
  out.push({ d: ellipseD(x - w * 0.4, y - S(12), S(3.4), S(5.2)), fill: 'world-glade-bloom-1', ...st(0.8) });
  // Shelves spiralling up, alternating sides, each a half-disc with a glowing rim.
  const shelves: [number, number, number, Cap][] = [[0.95, 10, 11, 'teal'], [-1, 22, 9.5, 'lilac'], [0.9, 32, 9, 'teal'], [-0.95, 42, 8, 'teal']];
  for (const [side, up, r, cap] of shelves) {
    const px = x + side * w * 0.9, py = y - S(up), rr = S(r);
    out.push({ glow: 'teal', cx: px + side * rr * 0.5, cy: py + S(2), rx: rr * 1.6, ry: rr, opacity: 0.5 } as unknown as Shape);
    out.push({ d: `M${n(px - rr)} ${n(py)} A${n(rr)} ${n(rr * 0.5)} 0 0 1 ${n(px + rr)} ${n(py)} Q${n(px)} ${n(py + rr * 0.35)} ${n(px - rr)} ${n(py)} Z`, fill: CAPS[cap].lit, ...st(0.9) });
    out.push({ d: `M${n(px - rr * 0.9)} ${n(py + rr * 0.06)} Q${n(px)} ${n(py + rr * 0.38)} ${n(px + rr * 0.9)} ${n(py + rr * 0.06)}`, stroke: 'world-glade-bloom-3', width: 1.2 * s, round: true });
  }
  // A cap at the crown of the break.
  out.push(...mushroom(kit, x - S(2), y - h - S(2), s, { h: 14, r: 15, glow: 0.8 }));
  out.push(...clump(kit, x + S(22), y + S(2), s));
  return out;
};
