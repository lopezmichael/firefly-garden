import { buildBoard, HINT_CROSS_MAX, HINT_REASONS, PLAYER_CONFIG, pointReason, REMOVE_REASONS, ruleOutReason, STUCK_REASONS, ZERO_BUSH_REASON, ZERO_MUSHROOM_REASON } from '@firefly/core';
import type { Evaluation, Pieces, TechniqueId } from '@firefly/core';
import { WRONG_X_REASON } from '../src/state/play.ts';
import type { ShownHint } from '../src/state/play.ts';
import { readFileSync } from 'node:fs';
import { boardStatus, finishedStatus, FIRST_GARDEN, introStatus, noticeStatus } from '../src/state/status.ts';
import type { Notice, StatusText } from '../src/state/status.ts';

/**
 * Shared by the wording-length unit test (status.test.ts) and the browser smoke test
 * (e2e/smoke.spec.ts), which shows each of these in the real card at 320 and 360 px.
 */

const coins = PLAYER_CONFIG.economy.coinsPerSolve;
const PIECES: readonly Pieces[] = ['bush', 'mushroom', 'mixed'];

/** A garden of bushes, and one with mushrooms: cell 0 a mushroom, cell 1 a bush. */
export const BUSHES = buildBoard({ id: 'b', w: 3, h: 1, mask: ['###'], bushes: [[0, 0, 1], [0, 1, 1]] });
export const GLADE = buildBoard({ id: 'm', w: 3, h: 1, mask: ['###'], bushes: [[0, 1, 1]], twists: { mushrooms: [[0, 0, 1]] } });

/** A typed evaluation for wording tests: only what the status words read, nothing cast away. */
export function evaluation(o: { solved?: boolean; conflicts?: number[]; over?: boolean; unlit?: number }): Evaluation {
  return {
    fireflies: [], lit: [], conflicts: o.conflicts ?? [], unlit: o.unlit ?? 0, solved: o.solved ?? false,
    bushes: o.over ? [{ cell: 0, want: 1, have: 2, state: 'over' }] : [],
  };
}

/** The chapter intros in the shipped manifest. */
export function shippedIntros(): { title: string; sub: string }[] {
  const manifest = JSON.parse(readFileSync(new URL('../../../levels/manifest.json', import.meta.url), 'utf8')) as {
    chapters: { intro?: { title: string; sub: string } | null }[];
  };
  const seen = new Map<string, { title: string; sub: string }>();
  for (const c of manifest.chapters) if (c.intro) seen.set(c.intro.title, c.intro);
  return [...seen.values()];
}

/**
 * Every message the status card can show, with worst-case numbers, so the length budget below
 * covers all of them (hint reasons included). A new notice kind fails to compile until it has a
 * sample here.
 */
export function everyStatus(): StatusText[] {
  const dark = evaluation({ unlit: 888 });
  const notices: { readonly [K in Exclude<Notice['kind'], 'hint'>]: Extract<Notice, { kind: K }> } = {
    locked: { kind: 'locked' },
    'no-hints': { kind: 'no-hints' },
    'tip-hold': { kind: 'tip-hold' },
    reset: { kind: 'reset' },
    'jar-empty': { kind: 'jar-empty' },
    'tip-cross': { kind: 'tip-cross' },
  };
  const hint = (h: ShownHint, again = false) => noticeStatus({ kind: 'hint', hint: h, again });
  const cross = (cells: number[], technique: TechniqueId, pieces: Pieces, reason: string): ShownHint => {
    const part = { cells, technique, pieces, reason, because: [0] };
    return { kind: 'cross', ...part, parts: [part] };
  };
  const out: StatusText[] = [finishedStatus(), FIRST_GARDEN];
  // The board's own lines, on a garden of bushes and on one with mushrooms.
  for (const board of [BUSHES, GLADE]) {
    out.push(
      boardStatus(evaluation({ solved: true }), board, false, 1000),
      boardStatus(evaluation({ conflicts: [1, 2] }), board, false, coins),
      boardStatus(evaluation({ over: true }), board, false, coins),
      boardStatus(dark, board, false, coins, 0),
      boardStatus(dark, board, true, coins),
      boardStatus(dark, board, false, coins),
      boardStatus(evaluation({}), board, false, coins),
    );
  }
  // Every chapter intro the manifest ships (written in scripts/launch-plan.ts).
  out.push(...shippedIntros().map(introStatus), ...Object.values(notices).map((n) => noticeStatus(n)));
  out.push(hint(cross([0, 1, 2, 3], 'T1-satisfied', 'bush', ZERO_BUSH_REASON)));
  out.push(hint(cross([0, 1, 2, 3], 'T1-satisfied', 'mushroom', ZERO_MUSHROOM_REASON)));
  out.push(hint({ kind: 'wrong-x', cell: 0, reason: WRONG_X_REASON }));
  for (const reason of Object.values(STUCK_REASONS)) {
    const point: ShownHint = { kind: 'point', technique: null, pieces: 'bush', reason, because: [0], target: 0 };
    out.push(hint(point), hint(point, true));
  }
  for (const reason of Object.values(REMOVE_REASONS)) out.push(hint({ kind: 'remove', cell: 0, reason }));
  // Every technique's heading, line and closer look, worded for each kind of piece.
  for (const technique of Object.keys(HINT_REASONS) as TechniqueId[]) {
    for (const pieces of PIECES) {
      const point: ShownHint = { kind: 'point', technique, pieces, reason: pointReason(technique, pieces), because: [0], target: 0 };
      out.push(hint(point), hint(point, true));
      for (const n of [1, HINT_CROSS_MAX]) {
        out.push(hint(cross(Array.from({ length: n }, (_, i) => i), technique, pieces, ruleOutReason(technique, n, pieces))));
      }
    }
  }
  // Each distinct message once (the browser test shows every one in the real card).
  return [...new Map(out.map((st) => [`${st.tone}|${st.title}|${st.sub}`, st])).values()];
}

