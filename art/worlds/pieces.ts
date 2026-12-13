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

// ---- Stand-in heroes for the new worlds (exploration, 2026-12-13).

/** Snail's Spiral: a giant spiral shell, a round door at its mouth. */
export const shellHouse: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const out: Shape[] = [glow('warm', x, y - S(16), S(44), S(26), 0.45), k.shadow(x, y, S(26), S(9))];
  out.push({ d: ellipseD(x, y - S(24), S(26), S(24)), fill: k.T.bloom[1], ...st });
  out.push({ d: `M${n(x - S(26))} ${n(y - S(24))} A${n(S(26))} ${n(S(24))} 0 0 1 ${n(x)} ${n(y - S(48))} Q${n(x - S(14))} ${n(y - S(30))} ${n(x - S(8))} ${n(y - S(4))} Q${n(x - S(20))} ${n(y - S(10))} ${n(x - S(26))} ${n(y - S(24))} Z`, fill: k.T.bloom[0] });
  // The whorl: a spiral drawn as shrinking arcs.
  let d = `M${n(x + S(20))} ${n(y - S(24))}`;
  for (let r = 20, a = 0; r > 2; r *= 0.72, a++) {
    const sgn = a % 2 ? 1 : -1;
    d += ` A${n(S(r))} ${n(S(r * 0.92))} 0 0 0 ${n(x + sgn * S(r * 0.72))} ${n(y - S(24))}`;
  }
  out.push({ d, stroke: k.T.line, width: 1.2 * s, round: true });
  out.push({ d: ellipseD(x, y - S(24), S(26), S(24)), ...st });
  out.push({ d: `M${n(x - S(5))} ${n(y + S(1))} V${n(y - S(8))} A${n(S(5))} ${n(S(5))} 0 0 1 ${n(x + S(5))} ${n(y - S(8))} V${n(y + S(1))} Z`, fill: 'isle-glow-edge', ...k.st(0.9) });
  return out;
};

/** Lily Isles: a great lotus open on the water, glowing at its heart. */
export const lotus: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(0.9);
  const out: Shape[] = [glow('warm', x, y - S(8), S(40), S(20), 0.5), { d: ellipseD(x, y, S(26), S(11)), fill: 'isle-pad', ...st }];
  const petal = (a: number, len: number, fill: string) => {
    const dx = Math.cos(a), dy = Math.sin(a) * 0.5;
    const tip: [number, number] = [x + dx * S(len), y - S(6) + dy * S(len) - S(len * 0.5)];
    const w = S(len * 0.32);
    out.push({ d: `M${n(x)} ${n(y - S(4))} Q${n(x + dx * S(len * 0.5) - dy * w * 2)} ${n(y - S(4) + dy * S(len * 0.5) - w)} ${n(tip[0])} ${n(tip[1])} Q${n(x + dx * S(len * 0.5) + dy * w * 2)} ${n(y - S(4) + dy * S(len * 0.5) + w)} ${n(x)} ${n(y - S(4))} Z`, fill, ...st });
  };
  for (const a of [Math.PI, 0, Math.PI * 0.8, Math.PI * 0.2]) petal(a, 22, k.T.bloom[1]);
  for (const a of [Math.PI * 0.62, Math.PI * 0.38, Math.PI * 0.5]) petal(a + Math.PI, 18, k.T.bloom[0]);
  out.push({ d: circleD(x, y - S(14), S(4)), fill: 'isle-glow', ...st });
  return out;
};

/** Hedge Maze: a sundial on a round plinth. */
export const sundial: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1);
  return [
    k.shadow(x, y, S(18), S(7)),
    { d: `M${n(x - S(16))} ${n(y - S(6))} V${n(y)} A${n(S(16))} ${n(S(7))} 0 0 0 ${n(x + S(16))} ${n(y)} V${n(y - S(6))}`, fill: k.T.side[1], ...st },
    { d: ellipseD(x, y - S(6), S(16), S(7)), fill: k.T.path, ...st },
    { d: rectD(x - S(4), y - S(26), S(8), S(20)), fill: k.T.side[0], ...st },
    { d: ellipseD(x, y - S(26), S(12), S(5)), fill: k.T.bloom[2], ...st },
    { d: polyD([[x - S(1), y - S(26)], [x + S(8), y - S(27)], [x - S(1), y - S(38)]]), fill: k.T.line, opacity: 0.8 },
  ];
};

/** Honey Meadow: a giant hive, banded, with its door glowing. */
export const giantHive: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const out: Shape[] = [glow('warm', x, y - S(18), S(44), S(28), 0.5), k.shadow(x, y, S(22), S(8))];
  const bands = [[0, 20], [-11, 19], [-21, 16], [-30, 12], [-37, 7]] as const;
  for (const [dy, r] of bands) {
    out.push({ d: ellipseD(x, y + S(dy) - S(5), S(r), S(r * 0.45 + 3)), fill: dy % 2 ? k.T.bloom[1] : k.T.bloom[0], ...st });
  }
  out.push({ d: `M${n(x - S(5))} ${n(y + S(1))} V${n(y - S(6))} A${n(S(5))} ${n(S(5))} 0 0 1 ${n(x + S(5))} ${n(y - S(6))} V${n(y + S(1))} Z`, fill: 'isle-glow-edge', ...k.st(0.9) });
  return out;
};

/** Tide Pool Cove: a little striped lighthouse, its lamp glowing. */
export const lighthouse: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const out: Shape[] = [glow('warm', x, y - S(62), S(46), S(26), 0.75), k.shadow(x, y, S(14), S(5))];
  const body = `M${n(x - S(11))} ${n(y)} L${n(x - S(7))} ${n(y - S(50))} L${n(x + S(7))} ${n(y - S(50))} L${n(x + S(11))} ${n(y)} A${n(S(11))} ${n(S(4))} 0 0 1 ${n(x - S(11))} ${n(y)} Z`;
  out.push({ d: body, fill: k.T.path });
  for (const [a, b] of [[8, 18], [30, 40]] as const) out.push({ d: polyD([[x - S(11 - a * 0.08), y - S(a)], [x + S(11 - a * 0.08), y - S(a)], [x + S(11 - b * 0.08), y - S(b)], [x - S(11 - b * 0.08), y - S(b)]]), fill: k.T.bloom[0] });
  out.push({ d: body, ...st });
  out.push({ d: rectD(x - S(6), y - S(62), S(12), S(12)), fill: 'isle-glow', ...st });
  out.push({ d: polyD([[x - S(9), y - S(62)], [x, y - S(72)], [x + S(9), y - S(62)]]), fill: k.T.bloom[0], ...st });
  return out;
};

/** Cloud Terraces: a rainbow arch over a little cloud. */
export const rainbow: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const out: Shape[] = [k.shadow(x, y, S(26), S(8))];
  const cols = ['isle-lantern-1', 'isle-lantern-4', 'isle-lantern-2', 'isle-lantern-3', 'isle-lantern-5'];
  cols.forEach((c, k2) => {
    const r = S(30 - k2 * 4);
    out.push({ d: `M${n(x - r)} ${n(y - S(4))} A${n(r)} ${n(r * 1.05)} 0 0 1 ${n(x + r)} ${n(y - S(4))}`, stroke: c, width: 4.2 * s, round: true });
  });
  for (const [dx, r] of [[-27, 7], [-20, 6], [24, 7], [30, 5.5]] as const) out.push({ d: circleD(x + S(dx), y - S(4), S(r)), fill: 'isle-light', ...k.st(0.8) });
  return out;
};

/** Prism Falls: a tall crystal prism on a basin, throwing a rainbow fan. */
export const prism: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const out: Shape[] = [glow('mote', x, y - S(30), S(36), S(34), 0.55), k.shadow(x, y, S(16), S(6))];
  const cols = ['isle-lantern-1', 'isle-lantern-4', 'isle-lantern-2', 'isle-lantern-3', 'isle-lantern-5'];
  cols.forEach((c, k2) => out.push({ d: polyD([[x + S(4), y - S(30)], [x + S(40), y - S(46) + S(k2 * 6)], [x + S(40), y - S(41) + S(k2 * 6)]]), fill: c, opacity: 0.55 }));
  out.push({ d: polyD([[x - S(9), y - S(2)], [x - S(6), y - S(44)], [x, y - S(54)], [x, y + S(1)]]), fill: 'isle-light', opacity: 0.85, ...st });
  out.push({ d: polyD([[x, y + S(1)], [x, y - S(54)], [x + S(7), y - S(44)], [x + S(9), y - S(3)]]), fill: k.T.water, opacity: 0.9, ...st });
  return out;
};

/** A beehive at a larger size (the kit's hives). */
export const hives: Fn = (k, x, y, s) => k.hives(x, y, s);

/** One crystal shard leaning `lean` px, `h` tall and `w` wide: a lit face, a shaded face, a bright edge. */
function shard(k: Kit, x: number, y: number, w: number, h: number, lean: number): Shape[] {
  const st = k.st(1);
  const top: [number, number] = [x + lean, y - h];
  return [
    { d: polyD([[x - w, y], [x - w * 0.8 + lean * 0.7, y - h * 0.72], top, [x, y + w * 0.3]]), fill: 'mock-crystal', ...st },
    { d: polyD([[x, y + w * 0.3], top, [x + w * 0.8 + lean * 0.7, y - h * 0.7], [x + w, y]]), fill: 'mock-crystal-lo', ...st },
    { d: polyD([[x - w * 0.55, y - h * 0.2], [x - w * 0.5 + lean * 0.6, y - h * 0.62]]), stroke: 'mock-crystal-hi', width: 1.3, round: true },
  ];
}

/** Crystal Grotto: a small cluster of crystals, glowing. */
export const crystals: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  return [
    glow('mote', x, y - S(14), S(24), S(20), 0.5), k.shadow(x, y, S(12), S(4.5)),
    ...shard(k, x - S(7), y - S(1), S(4), S(15), S(-4)), ...shard(k, x + S(6), y, S(4), S(13), S(3)), ...shard(k, x, y + S(2), S(5.5), S(24), S(1)),
  ];
};

/** Crystal Grotto's hero: a great geode cluster, one tall spire among many. */
export const geode: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const out: Shape[] = [glow('mote', x, y - S(40), S(52), S(50), 0.7), k.shadow(x, y, S(26), S(9))];
  for (const [dx, dy, w, h, l] of [[-20, -4, 6, 26, -8], [18, -5, 6, 30, 7], [-11, 2, 7, 40, -4], [10, 3, 7, 44, 4], [-25, 6, 5, 18, -9], [25, 6, 5, 16, 8]] as const) {
    out.push(...shard(k, x + S(dx), y + S(dy), S(w), S(h), S(l)));
  }
  out.push(...shard(k, x, y + S(6), S(10), S(70), S(1)));
  return out;
};

/** The Great Stump's hero: a young tree growing from the old stump's heart, its lantern lit. */
export const heartSapling: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  return [glow('warm', x, y - S(36), S(40), S(36), 0.7), ...k.sphereTree(x, y, 1.25 * s, k.T.bloom[0], 2), ...k.lamp(x + S(16), y + S(4), 0.8 * s)];
};

/** Tide Pool Cove: an old rowing boat turned over as a cottage, a round door and porthole lit, a stovepipe on its keel. */
export const boatHouse: Fn = (k, x, y, s) => {
  const S = (v: number) => v * s;
  const st = k.st(1.1);
  const rx = S(30), ry = S(34), base = y + S(2);
  // The hull, bow to the left and stern to the right: a half-ellipse on its gunwale, lit on the left.
  const half = (side: -1 | 1) => `M${n(x)} ${n(base)} L${n(x + side * rx)} ${n(base - S(4))} A${n(rx)} ${n(ry)} 0 0 ${side < 0 ? 1 : 0} ${n(x)} ${n(base - ry)} Z`;
  const out: Shape[] = [glow('warm', x, y - S(14), S(40), S(26), 0.7), k.shadow(x, y + S(2), S(32), S(8))];
  out.push({ d: half(-1), fill: 'mock-hull' }, { d: half(1), fill: 'mock-hull-lo' });
  // Planks: two strakes following the hull's curve, and the keel along its top.
  for (const f of [0.42, 0.72]) out.push({ d: `M${n(x - rx * f * 1.25)} ${n(base - S(4))} A${n(rx * f * 1.25)} ${n(ry * f * 1.1)} 0 0 1 ${n(x + rx * f * 1.25)} ${n(base - S(4))}`, stroke: 'mock-hull-line', width: 1, round: true, opacity: 0.7 });
  out.push({ d: `M${n(x - rx)} ${n(base - S(4))} L${n(x)} ${n(base)} L${n(x + rx)} ${n(base - S(4))} A${n(rx)} ${n(ry)} 0 0 0 ${n(x - rx)} ${n(base - S(4))} Z`, ...st });
  out.push({ d: `M${n(x - S(3))} ${n(base - ry - S(1))} L${n(x + S(3))} ${n(base - ry - S(1))}`, stroke: k.T.line, width: 3.2 * s, round: true });
  // The round-topped door and a porthole, both lit.
  out.push({ d: `M${n(x - S(6))} ${n(base)} V${n(base - S(13))} A${n(S(6))} ${n(S(6))} 0 0 1 ${n(x + S(6))} ${n(base - S(13))} V${n(base)} Z`, fill: 'isle-glow-edge', ...k.st(0.9) });
  out.push({ d: circleD(x - S(17), base - S(17), S(3.6)), fill: 'isle-glow', ...k.st(0.9) });
  // The stovepipe, and a rope coil and an oar leaning by the door.
  out.push(...block(k, x + S(12), base - ry + S(8), S(5), S(12), k.T.side[0], k.T.side[1], k.T.line));
  out.push({ d: `M${n(x + S(22))} ${n(base + S(3))} L${n(x + S(31))} ${n(base - S(26))}`, stroke: 'mock-oar', width: 2.4 * s, round: true });
  out.push({ d: polyD([[x + S(29), y - S(22)], [x + S(33), y - S(32)], [x + S(35), y - S(31)], [x + S(32), y - S(21)]]), fill: 'mock-oar', ...k.st(0.8) });
  out.push({ d: ellipseD(x + S(16), base + S(4), S(5), S(2.4)), fill: 'mock-rope', ...k.st(0.8) });
  return out;
};
