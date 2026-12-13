/**
 * Pip, the island's firefly, and Pip's emotes (B11; Q11: Pip never speaks). The painted Pip of 28 Nov
 * (`art/ui-critique/pip/`) drawn flat in the island's style: an ink head with big eyes, curled
 * antennae with lit tips, rose-petal wings, a wildflower garland and a paper-lantern belly with a red
 * tassel. An emote is a face, sometimes a raised arm, and sometimes a symbol in a paper bubble, never
 * words. Shapes are drawn about (0, 0), the belly's middle, at unit `u` (the head is 1.3 u wide);
 * the scene moves them into place. Pure.
 */

import { circleD, crescentD, ellipseD, lineD, n, polyD, polylineD, rectD } from './paint.ts';
import type { Pt, Shape } from './paint.ts';

export type PipFace = 'smile' | 'happy' | 'wonder' | 'sleepy';
export type EmoteSymbol = 'heart' | 'bang' | 'moon' | 'firefly';
export type Emote = 'wave' | 'heart' | 'wonder' | 'doze' | 'today';

/** Each emote's face, whether Pip's arm is up, and the symbol in its bubble (none: the wave). */
export const EMOTES: Readonly<Record<Emote, { readonly face: PipFace; readonly arm: boolean; readonly symbol: EmoteSymbol | null }>> = {
  wave: { face: 'smile', arm: true, symbol: null },
  heart: { face: 'happy', arm: false, symbol: 'heart' },
  wonder: { face: 'wonder', arm: false, symbol: 'bang' },
  doze: { face: 'sleepy', arm: false, symbol: 'moon' },
  today: { face: 'smile', arm: false, symbol: 'firefly' },
};

const curve = (f: (t: number) => Pt, k: number): Pt[] => Array.from({ length: k + 1 }, (_, i) => f(i / k));
const arc = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] => curve((t) => [cx + Math.cos(a0 + (a1 - a0) * t) * r, cy + Math.sin(a0 + (a1 - a0) * t) * r], 12);
/** An ellipse turned by `a`, as a polygon. */
const turned = (x: number, y: number, rx: number, ry: number, a: number): string => {
  const c = Math.cos(a), s = Math.sin(a);
  return polyD(curve((t) => { const p = t * 2 * Math.PI, u = Math.cos(p) * rx, v = Math.sin(p) * ry; return [x + u * c - v * s, y + u * s + v * c]; }, 16));
};

/** The garland's flowers round the neck, a ring in perspective: `depth` +1 at the front, -1 at the back. */
const GARLAND = ['blossom', 'rose', 'forget', 'blossom', 'forget', 'rose', 'blossom', 'forget', 'rose', 'blossom', 'forget', 'rose', 'blossom', 'forget'] as const;

/** The box Pip's body and its glow fill about the belly's middle, at unit 40 (the scene bakes it so). */
export const PIP_BOX = { x: -90, y: -90, w: 180, h: 205 } as const;

/** Where Pip's right arm meets the belly: a wave turns the raised arm about it. */
export const shoulder = (u: number): Pt => [0.62 * u, 0.25 * u];

/** An arm, a little stub from the belly's side (`side` -1 left, +1 right), down or raised. */
export function pipArm(u: number, up: boolean, side: -1 | 1 = 1): Shape[] {
  const sx = side * shoulder(u)[0], sy = shoulder(u)[1], ex = sx + side * 0.32 * u, ey = sy + (up ? -0.6 : 0.25) * u;
  return [
    { d: polylineD(curve((t) => [sx + (ex - sx) * t + side * Math.sin(t * 3) * 0.05 * u, sy + (ey - sy) * t], 10)), stroke: 'pip-head', width: 0.11 * u, round: true },
    { d: ellipseD(ex, ey, 0.13 * u, 0.11 * u), fill: 'pip-head', stroke: 'pip-head-line', width: 0.025 * u, round: true },
  ];
}

/** Pip but the right arm (`pipArm`), with `face`: wings, belly, left arm, tassel, garland, head, antennae, face. */
export function pipBody(u: number, face: PipFace): Shape[] {
  const w = (v: number) => (v * u) / 40;
  const out: Shape[] = [{ glow: 'mote', cx: 0, cy: 0.55 * u, rx: 2.1 * u, ry: 2.1 * u, opacity: 0.85 }];

  // Wings: a big and a small rose petal each side, behind the body.
  const petal = (ax: number, ay: number, len: number, wid: number, ang: number) => curve((t) => {
    const a = t * 2 * Math.PI, along = ((1 - Math.cos(a)) / 2) * len, across = Math.sin(a) * wid * Math.sin((Math.PI * (1 - Math.cos(a))) / 2) ** 0.8;
    return [ax + Math.cos(ang) * along - Math.sin(ang) * across, ay + Math.sin(ang) * along + Math.cos(ang) * across];
  }, 30);
  for (const d of [-1, 1]) for (const [len, wid, ang, dy] of [[1.27, 0.41, -0.55, -0.15], [0.86, 0.28, 0.1, 0.12]] as const) {
    const a = d < 0 ? Math.PI - ang : ang, ax = d * 0.3 * u, ay = -0.2 * u + dy * u;
    out.push(
      { d: polyD(petal(ax, ay, len * u, wid * u, a)), fill: 'pip-wing', stroke: 'pip-wing-line', width: w(1.4), round: true },
      { d: polyD(petal(ax, ay, len * u * 0.4, wid * u * 0.55, a)), fill: 'pip-wing-deep', opacity: 0.8 },
      { d: lineD([ax, ay], [ax + Math.cos(a) * len * u * 0.8, ay + Math.sin(a) * len * u * 0.8]), stroke: 'pip-wing-vein', width: w(1), round: true },
    );
  }

  // The lantern belly: warm paper lit from inside, four ribs, a wooden cap ring.
  const half = (s: number, k: number) => k * 0.82 * Math.sin(Math.PI * Math.min(0.999, 0.06 + s * 0.94)) ** 0.62 * (0.72 + 0.4 * s);
  const belly = (c0: number, k: number): Pt[] => {
    const t0 = c0 - 0.18 * k, b0 = c0 + 1.2 * k;
    return [...curve((s) => [half(s, k), t0 + (b0 - t0) * s], 24), ...curve((s) => [-half(1 - s, k), t0 + (b0 - t0) * (1 - s)], 24)];
  };
  const top = -0.18 * u, bot = 1.2 * u;
  out.push(
    { d: polyD(belly(0, u)), fill: 'pip-belly', stroke: 'isle-ink', width: w(2.2), round: true },
    { d: polyD(belly(0.14 * u, 0.7 * u)), fill: 'pip-belly-core' },
    { d: ellipseD(-0.12 * u, 0.5 * u, 0.22 * u, 0.32 * u), fill: 'pip-belly-hot', opacity: 0.8 },
  );
  for (const k of [-0.55, -0.2, 0.2, 0.55]) {
    out.push({ d: polylineD(curve((t) => { const y = top + 0.05 * u + (bot - top - 0.1 * u) * t; return [k * half((y - top) / (bot - top), u) * 1.05, y]; }, 14)), stroke: 'pip-rib', width: w(1), opacity: 0.6, round: true });
  }
  out.push(...pipArm(u, false, -1), { d: ellipseD(0, top + 0.02 * u, 0.4 * u, 0.11 * u), fill: 'pip-wood' });

  // The red tassel.
  out.push(
    { d: lineD([0, bot - 0.04 * u], [0, bot + 0.22 * u]), stroke: 'pip-cord', width: w(2), round: true },
    { d: ellipseD(0, bot - 0.02 * u, 0.14 * u, 0.05 * u), fill: 'pip-wood' },
    { d: ellipseD(0, bot + 0.26 * u, 0.09 * u, 0.07 * u), fill: 'pip-tassel' },
    ...[-0.06, 0, 0.06].map((dx): Shape => ({ d: lineD([dx * u * 0.6, bot + 0.3 * u], [dx * u, bot + 0.5 * u]), stroke: 'pip-tassel', width: w(1.2), round: true })),
  );

  // The wildflower garland: its back half behind the head, its front half over the chin.
  const items = GARLAND.map((kind, k) => {
    const th = (k / GARLAND.length) * 2 * Math.PI + 0.13, depth = Math.sin(th);
    return { x: Math.cos(th) * 0.64 * u, y: -0.2 * u + depth * 0.25 * u + Math.max(0, depth) ** 2 * 0.07 * u, r: u * (0.135 + (0.05 * (depth + 1)) / 2), kind, k, depth, th };
  });
  const flower = (it: (typeof items)[number]): Shape[] => {
    const a = it.th + 1.9;
    const s: Shape[] = [-1, 1].map((side): Shape => ({ d: turned(it.x + Math.cos(a) * it.r * 0.9 * side, it.y + Math.sin(a) * it.r * 0.45 * side + it.r * 0.25, it.r * 0.75, it.r * 0.32, a), fill: side > 0 ? 'pip-leaf' : 'pip-leaf-lo' }));
    if (it.kind === 'rose') {
      return [...s,
        { d: circleD(it.x, it.y, it.r * 0.78), fill: 'pip-rose', stroke: 'pip-rose-line', width: w(0.7) },
        { d: polylineD(curve((t) => [it.x + Math.cos(t * 9) * it.r * 0.5 * (1 - t), it.y + Math.sin(t * 9) * it.r * 0.45 * (1 - t)], 16)), stroke: 'isle-rose-swirl', width: w(0.7), round: true }];
    }
    const forget = it.kind === 'forget';
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * 2 * Math.PI + it.k;
      s.push({ d: circleD(it.x + Math.cos(pa) * it.r * 0.55, it.y + Math.sin(pa) * it.r * 0.5, it.r * 0.42), fill: forget ? 'pip-forget' : 'pip-blossom', stroke: 'isle-ink', width: w(0.4), strokeOpacity: 0.5 });
    }
    s.push({ d: circleD(it.x, it.y, it.r * 0.24), fill: forget ? 'pip-forget-heart' : 'pip-blossom-heart', stroke: 'isle-ink', width: w(0.5) });
    return s;
  };
  const byDepth = (front: boolean) => items.filter((it) => it.depth > 0 === front).sort((a, b) => a.depth - b.depth).flatMap(flower);
  out.push(...byDepth(false));

  // The head: a round ink ball with a highlight.
  const hy = -0.64 * u, hr = 0.6 * u;
  out.push(
    { d: ellipseD(0, hy, hr * 1.1, hr * 0.92), fill: 'pip-head', stroke: 'pip-head-line', width: w(2.2) },
    { d: ellipseD(-hr * 0.35, hy - hr * 0.45, hr * 0.32, hr * 0.18), fill: 'pip-head-hi' },
  );

  // Antennae curling out to tiny lights; they droop while Pip dozes.
  for (const d of [-1, 1]) {
    const pts = curve((t) => face === 'sleepy'
      ? [d * (0.16 * u + t * 0.55 * u), hy - hr * 0.8 - Math.sin(t * Math.PI * 0.8) * 0.35 * u + t * t * 0.3 * u]
      : [d * (0.16 * u + t * 0.42 * u + Math.sin(t * Math.PI * 0.9) * 0.22 * u - t * t * t * 0.12 * u), hy - hr * 0.8 - t * 0.8 * u + t * t * t * 0.26 * u], 18);
    const [ex, ey] = pts[18]!;
    out.push(
      { d: polylineD(pts), stroke: 'pip-head-line', width: w(1.8), round: true },
      { glow: 'mote', cx: ex, cy: ey, rx: 0.26 * u, ry: 0.26 * u },
      { d: circleD(ex, ey, 0.07 * u), fill: 'pip-tip', stroke: 'pip-head-line', width: w(1) },
    );
  }

  out.push(...faceShapes(face, u, hy), ...byDepth(true));
  return out;
}

function faceShapes(face: PipFace, u: number, hy: number): Shape[] {
  const ey = hy + 0.04 * u, ex = 0.25 * u, my = hy + 0.27 * u;
  const eye = (d: number, big = 1): Shape[] => [
    { d: ellipseD(d * ex, ey, 0.14 * u * big, 0.18 * u * big), fill: 'pip-eye' },
    { d: ellipseD(d * ex + 0.01 * u, ey + 0.03 * u, 0.1 * u * big, 0.13 * u * big), fill: 'pip-pupil' },
    { d: circleD(d * ex - 0.03 * u * big, ey - 0.04 * u * big, 0.045 * u * big), fill: 'isle-light' },
  ];
  // A closed eye: an arc up when happy, a flat lid when asleep.
  const lid = (d: number, happy: boolean): Shape => ({
    d: polylineD(happy ? arc(d * ex, ey + 0.06 * u, 0.12 * u, Math.PI + 0.5, 2 * Math.PI - 0.5) : [[d * ex - 0.1 * u, ey + 0.02 * u], [d * ex + 0.1 * u, ey + 0.02 * u]]),
    stroke: 'pip-eye', width: 0.06 * u, round: true,
  });
  const cheeks = [-1, 1].map((d): Shape => ({ d: ellipseD(d * 0.44 * u, hy + 0.2 * u, 0.11 * u, 0.065 * u), fill: 'pip-cheek', opacity: 0.75 }));
  switch (face) {
    case 'smile': return [...eye(-1), ...eye(1), { d: polylineD(arc(0, my - 0.03 * u, 0.08 * u, 0.25, Math.PI - 0.25)), stroke: 'pip-eye', width: 0.045 * u, round: true }, ...cheeks];
    case 'happy': return [lid(-1, true), lid(1, true), { d: polyD(arc(0, my + 0.02 * u, 0.1 * u, 0, Math.PI)), fill: 'pip-mouth' }, ...cheeks];
    case 'wonder': return [...eye(-1, 1.18), ...eye(1, 1.18), { d: ellipseD(0, my + 0.02 * u, 0.05 * u, 0.06 * u), fill: 'pip-mouth' }, ...cheeks];
    case 'sleepy': return [lid(-1, false), lid(1, false), {
      d: `M${n(-0.09 * u)} ${n(my - 0.02 * u)} Q${n(-0.045 * u)} ${n(my + 0.06 * u)} 0 ${n(my - 0.01 * u)} Q${n(0.045 * u)} ${n(my + 0.06 * u)} ${n(0.09 * u)} ${n(my - 0.02 * u)}`,
      stroke: 'pip-eye', width: 0.045 * u, round: true,
    }, ...cheeks];
  }
}

/**
 * An emote's symbol in a paper bubble of radius `r` centred at (cx, cy): one outline, the round body
 * flowing into a tail that curves down to (tx, ty).
 */
export function emoteBubble(symbol: EmoteSymbol, cx: number, cy: number, r: number, tx: number, ty: number): Shape[] {
  const b = r / 7.2, a = Math.atan2(ty - cy, tx - cx);
  const at = (da: number, k = 1): string => `${n(cx + Math.cos(a + da) * r * k)} ${n(cy + Math.sin(a + da) * r * k)}`;
  // From the tail's far root the long way round to its near root, then out to the tip and back.
  const d = `M${at(0.42)} A${n(r)} ${n(r)} 0 1 1 ${at(-0.3)} Q${at(-0.05, 1.25)} ${n(tx)} ${n(ty)} Q${at(0.3, 1.18)} ${at(0.42)} Z`;
  return [{ d, fill: 'paper', stroke: 'pip-bubble-line', width: 0.8 * b, round: true }, ...symbolShapes(symbol, cx, cy, b)];
}

function symbolShapes(symbol: EmoteSymbol, cx: number, cy: number, b: number): Shape[] {
  switch (symbol) {
    case 'heart': return [{ d: `M${n(cx)} ${n(cy + 3.8 * b)} C${n(cx - 6 * b)} ${n(cy - 0.4 * b)} ${n(cx - 3 * b)} ${n(cy - 5.4 * b)} ${n(cx)} ${n(cy - 2.2 * b)} C${n(cx + 3 * b)} ${n(cy - 5.4 * b)} ${n(cx + 6 * b)} ${n(cy - 0.4 * b)} ${n(cx)} ${n(cy + 3.8 * b)} Z`, fill: 'seal' }];
    case 'bang': return [{ d: rectD(cx - 0.95 * b, cy - 4.6 * b, 1.9 * b, 5.6 * b), fill: 'isle-ink' }, { d: circleD(cx, cy + 3.1 * b, 1.1 * b), fill: 'isle-ink' }];
    case 'moon': return [
      { d: crescentD(cx - 0.6 * b, cy, 4.2 * b, 2.2 * b, -1.6 * b, 3.4 * b), fill: 'gold', stroke: 'pip-bubble-line', width: 0.45 * b },
      { d: circleD(cx + 3.2 * b, cy + 2.8 * b, 0.7 * b), fill: 'gold' },
      { d: circleD(cx + 3.6 * b, cy - 4 * b, 0.5 * b), fill: 'gold' },
    ];
    case 'firefly': return [
      { glow: 'mote', cx, cy: cy + 1 * b, rx: 5.5 * b, ry: 5.5 * b },
      { d: `M${n(cx - 0.5 * b)} ${n(cy - 1.5 * b)} C${n(cx - 3.5 * b)} ${n(cy - 4.5 * b)} ${n(cx - 5 * b)} ${n(cy - 1 * b)} ${n(cx - 1 * b)} ${n(cy - 0.5 * b)} Z M${n(cx + 0.5 * b)} ${n(cy - 1.5 * b)} C${n(cx + 3.5 * b)} ${n(cy - 4.5 * b)} ${n(cx + 5 * b)} ${n(cy - 1 * b)} ${n(cx + 1 * b)} ${n(cy - 0.5 * b)} Z`, fill: 'isle-light', stroke: 'isle-ink', width: 0.35 * b },
      { d: ellipseD(cx, cy + 1.3 * b, 1.7 * b, 2.1 * b), fill: 'isle-lantern-2', stroke: 'isle-ink', width: 0.35 * b },
      { d: circleD(cx, cy - 1.6 * b, 1.2 * b), fill: 'isle-ink' },
    ];
  }
}
