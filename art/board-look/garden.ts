import type { State } from './takes.ts';

// The garden both rounds draw: c11-open-3 (five bushes, three mushrooms), mid-solve, so every state
// shows: wanting, happy, too many, lit tiles, a crossing and (xCell) a tile for an X.
export const W = 5, H = 5;
export type Piece = 'bush' | 'mushroom';
export const blockers = new Map<number, { piece: Piece; want: number }>();
for (const [r, col, n] of [[3, 2, 2], [1, 3, 3], [3, 4, 1], [3, 0, 1], [1, 0, 2]] as const) blockers.set(r * W + col, { piece: 'bush', want: n });
for (const [r, col, n] of [[2, 3, 2], [0, 4, 2], [0, 1, 2]] as const) blockers.set(r * W + col, { piece: 'mushroom', want: n });
export const flies = new Set([[0, 0], [1, 1], [2, 2], [3, 3], [2, 4], [0, 3]].map(([r, col]) => r! * W + col!));
export const beams = new Array<number>(W * H).fill(0);
for (const f of flies) {
  beams[f]! += 1;
  for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    let r = Math.floor(f / W) + dr, col = (f % W) + dc;
    while (r >= 0 && r < H && col >= 0 && col < W && !blockers.has(r * W + col)) { beams[r * W + col]! += 1; r += dr; col += dc; }
  }
}
export function have(i: number, piece: Piece): number {
  const r = Math.floor(i / W), col = i % W;
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((dr === 0 && dc === 0) || (piece === 'mushroom' && dr !== 0 && dc !== 0)) continue;
    const rr = r + dr, cc = col + dc;
    if (rr >= 0 && rr < H && cc >= 0 && cc < W && flies.has(rr * W + cc)) n++;
  }
  return n;
}
export const stateOf = (want: number, h: number): State => (h > want ? 'over' : h === want ? 'met' : 'under');
export const xCell = [...Array(W * H).keys()].find((i) => !blockers.has(i) && beams[i] === 0);

