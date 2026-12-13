/**
 * Pip as designed for the painted home (`pip/pip.js`, 28 Nov), redrawn flat in the island's style for
 * the emote mocks (B11): the same shapes and proportions, flat fills with a soft outline in place of
 * the washes. Colours are the painted Pip's own, as hex (a mock: the game would name them as tokens).
 */
import { circleD, ellipseD, n } from '../../apps/game/src/view/island/paint.ts';
import type { Pt, Shape } from '../../apps/game/src/view/island/paint.ts';

export type Expr = 'smile' | 'happy' | 'wonder' | 'sleepy';
const LINE = '#2a1d14', HEAD_LINE = '#14111f', CREAM = '#fff6dc';
const poly = (ps: readonly Pt[]): string => `M${ps.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')} Z`;
const open = (ps: readonly Pt[]): string => `M${ps.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')}`;
const curve = (f: (t: number) => Pt, k: number): Pt[] => Array.from({ length: k + 1 }, (_, i) => f(i / k));
const arc = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] => curve((t) => [cx + Math.cos(a0 + (a1 - a0) * t) * r, cy + Math.sin(a0 + (a1 - a0) * t) * r], 12);

/** Pip with the belly's centre at (cx, cy), `u` the painted Pip's unit (its head is 0.6 u across). */
export function pipFlat(cx: number, cy: number, u: number, expr: Expr = 'smile', wave = false): Shape[] {
  const w = (v: number) => (v * u) / 40;
  const out: Shape[] = [{ glow: 'mote', cx, cy: cy + 0.55 * u, rx: 2.1 * u, ry: 2.1 * u, opacity: 0.85 }];

  // Wings: a big and a small rose petal each side, behind the body.
  const petal = (ax: number, ay: number, len: number, wid: number, ang: number) => curve((t) => {
    const a = t * 2 * Math.PI, along = ((1 - Math.cos(a)) / 2) * len, across = Math.sin(a) * wid * Math.sin((Math.PI * (1 - Math.cos(a))) / 2) ** 0.8;
    return [ax + Math.cos(ang) * along - Math.sin(ang) * across, ay + Math.sin(ang) * along + Math.cos(ang) * across];
  }, 30);
  for (const d of [-1, 1]) for (const [len, wid, ang, dy] of [[1.27, 0.41, -0.55, -0.15], [0.86, 0.28, 0.1, 0.12]] as const) {
    const a = d < 0 ? Math.PI - ang : ang, ax = cx + d * 0.3 * u, ay = cy - 0.2 * u + dy * u;
    out.push({ d: poly(petal(ax, ay, len * u, wid * u, a)), fill: '#f6c3d3', stroke: '#4a3a52', width: w(1.4), round: true });
    out.push({ d: poly(petal(ax, ay, len * u * 0.4, wid * u * 0.55, a)), fill: '#e48aa8', opacity: 0.8 });
    out.push({ d: open([[ax, ay], [ax + Math.cos(a) * len * u * 0.8, ay + Math.sin(a) * len * u * 0.8]]), stroke: '#c48aa0', width: w(1), round: true });
  }

  // The lantern belly: warm paper, a lit core, four ribs, a wooden cap ring.
  const top = cy - 0.18 * u, bot = cy + 1.2 * u;
  const widthAt = (s: number, uu: number) => uu * 0.82 * Math.sin(Math.PI * Math.min(0.999, 0.06 + s * 0.94)) ** 0.62 * (0.72 + 0.4 * s);
  const half = (s: number) => widthAt(s, u);
  const belly = (c0: number, uu: number): Pt[] => {
    const t0 = c0 - 0.18 * uu, b0 = c0 + 1.2 * uu;
    return [...curve((s) => [cx + widthAt(s, uu), t0 + (b0 - t0) * s], 24), ...curve((s) => [cx - widthAt(1 - s, uu), t0 + (b0 - t0) * (1 - s)], 24)];
  };
  out.push({ d: poly(belly(cy, u)), fill: '#ffc35e', stroke: LINE, width: w(2.2), round: true });
  out.push({ d: poly(belly(cy + 0.14 * u, 0.7 * u)), fill: '#ffe7a0' });
  out.push({ d: ellipseD(cx - 0.12 * u, cy + 0.5 * u, 0.22 * u, 0.32 * u), fill: '#fff8dc', opacity: 0.8 });
  for (const k of [-0.55, -0.2, 0.2, 0.55]) out.push({ d: open(curve((t) => { const y = top + 0.05 * u + (bot - top - 0.1 * u) * t; return [cx + k * half((y - top) / (bot - top)) * 1.05, y]; }, 14)), stroke: '#c27a2c', width: w(1), opacity: 0.6, round: true });

  // Arms: little stubs from the belly's sides; the right one up for a wave.
  for (const d of [-1, 1]) {
    const up = wave && d > 0, sx = cx + d * 0.62 * u, sy = cy + 0.25 * u, ex = sx + d * 0.32 * u, ey = sy + (up ? -0.6 : 0.25) * u;
    out.push({ d: open(curve((t) => [sx + (ex - sx) * t + d * Math.sin(t * 3) * 0.05 * u, sy + (ey - sy) * t], 10)), stroke: '#2c2a48', width: w(4.4), round: true });
    out.push({ d: ellipseD(ex, ey, 0.13 * u, 0.11 * u), fill: '#2c2a48', stroke: HEAD_LINE, width: w(1), round: true });
  }
  out.push({ d: ellipseD(cx, top + 0.02 * u, 0.4 * u, 0.11 * u), fill: '#4a2f1e' });

  // The red tassel.
  out.push({ d: open([[cx, bot - 0.04 * u], [cx, bot + 0.22 * u]]), stroke: '#8a2a1e', width: w(2), round: true });
  out.push({ d: ellipseD(cx, bot - 0.02 * u, 0.14 * u, 0.05 * u), fill: '#4a2f1e' });
  out.push({ d: ellipseD(cx, bot + 0.26 * u, 0.09 * u, 0.07 * u), fill: '#c8402e' });
  for (const dx of [-0.06, 0, 0.06]) out.push({ d: open([[cx + dx * u * 0.6, bot + 0.3 * u], [cx + dx * u, bot + 0.5 * u]]), stroke: '#c8402e', width: w(1.2), round: true });

  // The wildflower garland round the neck: its back half behind the head, its front half over the chin.
  const kinds = ['blossom', 'rose', 'forget', 'blossom', 'forget', 'rose', 'blossom', 'forget', 'rose', 'blossom', 'forget', 'rose', 'blossom', 'forget'] as const;
  const items = kinds.map((kind, k) => {
    const th = (k / kinds.length) * 2 * Math.PI + 0.13, depth = Math.sin(th);
    return { fx: cx + Math.cos(th) * 0.64 * u, fy: cy - 0.2 * u + depth * 0.25 * u + Math.max(0, depth) ** 2 * 0.07 * u, r: u * (0.135 + (0.05 * (depth + 1)) / 2), kind, k, depth, th };
  });
  const flower = (it: (typeof items)[number]): Shape[] => {
    const s: Shape[] = [];
    const a = it.th + 1.9;
    for (const side of [-1, 1]) s.push({ d: leaf(it.fx + Math.cos(a) * it.r * 0.9 * side, it.fy + Math.sin(a) * it.r * 0.45 * side + it.r * 0.25, it.r * 0.75, it.r * 0.32, a), fill: side > 0 ? '#4f8a52' : '#3d6b45' });
    if (it.kind === 'rose') {
      s.push({ d: circleD(it.fx, it.fy, it.r * 0.78), fill: '#ec8fab', stroke: '#5e1a2c', width: w(0.7) });
      s.push({ d: open(curve((t) => [it.fx + Math.cos(t * 9) * it.r * 0.5 * (1 - t), it.fy + Math.sin(t * 9) * it.r * 0.45 * (1 - t)], 16)), stroke: '#a8324f', width: w(0.7), round: true });
      return s;
    }
    const pc = it.kind === 'forget' ? '#9fc2ea' : '#fbe3ec', cc = it.kind === 'forget' ? '#f6e08a' : '#f2a7bd';
    for (let p = 0; p < 5; p++) { const pa = (p / 5) * 2 * Math.PI + it.k; s.push({ d: circleD(it.fx + Math.cos(pa) * it.r * 0.55, it.fy + Math.sin(pa) * it.r * 0.5, it.r * 0.42), fill: pc, stroke: LINE, width: w(0.4), strokeOpacity: 0.5 }); }
    s.push({ d: circleD(it.fx, it.fy, it.r * 0.24), fill: cc, stroke: LINE, width: w(0.5) });
    return s;
  };
  const back = items.filter((it) => it.depth <= 0).sort((a, b) => a.depth - b.depth), front = items.filter((it) => it.depth > 0).sort((a, b) => a.depth - b.depth);
  out.push(...back.flatMap(flower));

  // The head: a round indigo ball with a highlight.
  const hx = cx, hy = cy - 0.64 * u, hr = 0.6 * u;
  out.push({ d: ellipseD(hx, hy, hr * 1.1, hr * 0.92), fill: '#2c2a48', stroke: HEAD_LINE, width: w(2.2) });
  out.push({ d: ellipseD(hx - hr * 0.35, hy - hr * 0.45, hr * 0.32, hr * 0.18), fill: '#5a5a86' });

  // Antennae curling outward to tiny lights; when Pip dozes they droop.
  for (const d of [-1, 1]) {
    const droop = expr === 'sleepy';
    const pts = curve((t) => droop
      ? [hx + d * (0.16 * u + t * 0.55 * u), hy - hr * 0.8 - Math.sin(t * Math.PI * 0.8) * 0.35 * u + t * t * 0.3 * u]
      : [hx + d * (0.16 * u + t * 0.42 * u + Math.sin(t * Math.PI * 0.9) * 0.22 * u - t * t * t * 0.12 * u), hy - hr * 0.8 - t * 0.8 * u + t * t * t * 0.26 * u], 18);
    out.push({ d: open(pts), stroke: HEAD_LINE, width: w(1.8), round: true });
    const [ex, ey] = pts[18]!;
    out.push({ glow: 'mote', cx: ex, cy: ey, rx: 0.26 * u, ry: 0.26 * u }, { d: circleD(ex, ey, 0.07 * u), fill: '#fff1bf', stroke: HEAD_LINE, width: w(1) });
  }

  // The face.
  const ey = hy + 0.04 * u, ex = 0.25 * u;
  const eye = (d: number, big = 1): Shape[] => [
    { d: ellipseD(hx + d * ex, ey, 0.14 * u * big, 0.18 * u * big), fill: CREAM },
    { d: ellipseD(hx + d * ex + 0.01 * u, ey + 0.03 * u, 0.1 * u * big, 0.13 * u * big), fill: '#17121c' },
    { d: circleD(hx + d * ex - 0.03 * u * big, ey - 0.04 * u * big, 0.045 * u * big), fill: '#ffffff' },
  ];
  const lid = (d: number, up: boolean): Shape => ({ d: open(up ? arc(hx + d * ex, ey + 0.06 * u, 0.12 * u, Math.PI + 0.5, 2 * Math.PI - 0.5) : [[hx + d * ex - 0.1 * u, ey + 0.02 * u], [hx + d * ex + 0.1 * u, ey + 0.02 * u]]), stroke: CREAM, width: 0.06 * u, round: true });
  const my = hy + 0.27 * u;
  if (expr === 'smile') out.push(...eye(-1), ...eye(1), { d: open(arc(hx, my - 0.03 * u, 0.08 * u, 0.25, Math.PI - 0.25)), stroke: CREAM, width: 0.045 * u, round: true });
  if (expr === 'happy') out.push(lid(-1, true), lid(1, true), { d: `${open(arc(hx, my + 0.02 * u, 0.1 * u, 0, Math.PI))} Z`, fill: '#f2788f' });
  if (expr === 'wonder') out.push(...eye(-1, 1.18), ...eye(1, 1.18), { d: ellipseD(hx, my + 0.02 * u, 0.05 * u, 0.06 * u), fill: '#f2788f' });
  if (expr === 'sleepy') out.push(lid(-1, false), lid(1, false), { d: `M${n(hx - 0.09 * u)} ${n(my - 0.02 * u)} Q${n(hx - 0.045 * u)} ${n(my + 0.06 * u)} ${n(hx)} ${n(my - 0.01 * u)} Q${n(hx + 0.045 * u)} ${n(my + 0.06 * u)} ${n(hx + 0.09 * u)} ${n(my - 0.02 * u)}`, stroke: CREAM, width: 0.045 * u, round: true });
  for (const d of [-1, 1]) out.push({ d: ellipseD(hx + d * 0.44 * u, hy + 0.2 * u, 0.11 * u, 0.065 * u), fill: '#f28ca5', opacity: 0.75 });

  out.push(...front.flatMap(flower));
  return out;
}

function leaf(x: number, y: number, rx: number, ry: number, a: number): string {
  const c = Math.cos(a), s = Math.sin(a);
  return poly(curve((t) => { const p = t * 2 * Math.PI; const u = Math.cos(p) * rx, v = Math.sin(p) * ry; return [x + u * c - v * s, y + u * s + v * c]; }, 16));
}
