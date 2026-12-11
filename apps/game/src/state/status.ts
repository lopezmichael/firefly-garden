import type { Evaluation, TechniqueId } from '@firefly/core';
import type { ShownHint } from './play.ts';

/**
 * The status card's words: it teaches by reacting to the board (design
 * baseline, "From the mockup"). Pure so the wording is tested and kept in one
 * place.
 */

export type Tone = 'plain' | 'warn' | 'glow' | 'solved';

export interface StatusText {
  readonly title: string;
  readonly sub: string;
  readonly tone: Tone;
}

export type Notice =
  | { readonly kind: 'hint'; readonly hint: ShownHint }
  | { readonly kind: 'locked' }
  /** This garden's free hints are used and no rewarded video is available here. */
  | { readonly kind: 'no-hints' }
  /** One-time tip, after a hint first crosses tiles: the player can mark their own X. */
  | { readonly kind: 'tip-hold' }
  | { readonly kind: 'reset' }
  | { readonly kind: 'jar-empty' }
  /** One-time tip: beams crossed for the first time (state/teach.ts). */
  | { readonly kind: 'tip-cross' };

/** A pointing hint's heading: what the ring is round. */
const POINT_TITLES: Readonly<Record<TechniqueId, string>> = {
  'T1-needs-all': 'Look at this bush',
  'T2-bush-room': 'Look at this bush',
  'T1-satisfied': 'Look at this bush',
  'T3-overlap': 'Look at these two bushes',
  'T2-one-source': 'Look at this dark tile',
  'T4-lookahead': 'Look along these tiles',
  'T5-trial': 'Look along these tiles',
  'T1-count-complete': 'Look at the jar',
  'T3-count-bound': 'Look at the jar',
};

/** `jarLeft`: fireflies still in the jar (an empty jar on an unsolved board gets its own line). */
export function boardStatus(ev: Evaluation, firstMove: boolean, coinsPerSolve: number, jarLeft = 1): StatusText {
  if (ev.solved) return { title: 'The garden is glowing!', sub: `Solved · +${coinsPerSolve} coins`, tone: 'solved' };
  if (ev.conflicts.length > 0) {
    return { title: 'Fireflies can see each other', sub: 'Fireflies in the same row or column need a bush between them.', tone: 'warn' };
  }
  if (ev.bushes.some((b) => b.state === 'over')) {
    return { title: 'A bush has too many fireflies', sub: "Diagonals count too. Its number turns pink when it's over.", tone: 'warn' };
  }
  if (jarLeft === 0) {
    return { title: 'The garden isn\u2019t glowing yet', sub: 'Every firefly is out. Call one back and try another spot.', tone: 'plain' };
  }
  if (ev.unlit > 0) {
    return {
      title: `${ev.unlit} path ${ev.unlit === 1 ? 'tile' : 'tiles'} still dark`,
      sub: firstMove
        ? 'Tap a tile to send out a firefly. Bush dots fill as fireflies land.'
        : 'A bush blooms when all its dots are gold.',
      tone: 'plain',
    };
  }
  return { title: 'Every path is lit', sub: 'Now make each bush match its number.', tone: 'plain' };
}

/** Words for a notice. */
export function noticeStatus(n: Notice): StatusText {
  switch (n.kind) {
    case 'locked':
      return { title: 'Hint fireflies stay put', sub: "A hint firefly is always right, so it's locked in place.", tone: 'glow' };
    case 'no-hints':
      return { title: 'No hints left here', sub: 'This garden\u2019s hints are used. The X marks you have stay.', tone: 'plain' };
    case 'tip-hold':
      return { title: 'Mark your own X', sub: 'Hold a tile to mark it with an X. Hold again to clear it.', tone: 'glow' };
    case 'jar-empty':
      return { title: 'The jar is empty', sub: 'Tap a firefly on the board to call it back, then try another spot.', tone: 'plain' };
    case 'reset':
      return { title: 'Board cleared', sub: 'A hint\u2019s X marks stay.', tone: 'plain' };
    case 'tip-cross':
      return { title: 'Light can cross', sub: "Only fireflies can't see each other.", tone: 'glow' };
    case 'hint': {
      // A short one-line heading per kind; the reason goes in the sub-line, so a long reason
      // never grows the card (see the status-length test).
      const h = n.hint;
      if (h.kind === 'remove') return { title: "That firefly can't stay", sub: h.reason, tone: 'glow' };
      if (h.kind === 'wrong-x') return { title: 'No firefly on this tile', sub: h.reason, tone: 'glow' };
      if (h.kind === 'cross') {
        // Worded for the lead reason's own tiles (the ringed ones), so title and line agree.
        const n = h.parts[0]?.cells.length ?? h.cells.length;
        return { title: n === 1 ? 'No firefly on this tile' : 'No fireflies on these tiles', sub: h.reason, tone: 'glow' };
      }
      return { title: h.technique === null ? 'Look around here' : POINT_TITLES[h.technique], sub: h.reason, tone: 'glow' };
    }
  }
}

/**
 * The very first garden, before the first move: the goal, then the action (flow plan C). Later
 * gardens open with the plain line from `boardStatus`.
 */
export const FIRST_GARDEN: StatusText = {
  title: 'Light up every dark path',
  sub: 'Tap a tile to send out a firefly. Bush dots fill as fireflies land.',
  tone: 'plain',
};

/**
 * Whether an opening line (the first garden's, or a chapter's intro) may show: the board is truly
 * empty, nothing has been played on it, and no notice or solve owns the card. A resumed board
 * keeps its fireflies but restarts its move counters, so the counters alone can't say "untouched".
 */
export function opensUntouched(b: { placed: number; locked: number; placements: number; solved: boolean; notice: boolean }): boolean {
  return b.placed === 0 && b.locked === 0 && b.placements === 0 && !b.solved && !b.notice;
}

/** A chapter's first garden, before the first move: what the chapter brings (its manifest intro). */
export function introStatus(intro: { readonly title: string; readonly sub: string }): StatusText {
  return { title: intro.title, sub: intro.sub, tone: 'glow' };
}

/** The end of the build: every garden is lit. */
export function finishedStatus(): StatusText {
  return { title: 'Every garden is glowing!', sub: 'You lit every garden in this build. More gardens are on the way.', tone: 'solved' };
}

/** Share of path tiles that need light and have it, 0 to 100. */
export function litPercent(ev: Evaluation, needsLight: number): number {
  if (needsLight === 0) return 100;
  return Math.round(((needsLight - ev.unlit) / needsLight) * 100);
}

/** Where a solved garden sits: its place in a chapter, a bonus (reserve) garden in an area, or the day's garden. */
export type GardenPlace =
  | { readonly kind: 'main'; readonly index: number; readonly total: number; readonly area: string }
  | { readonly kind: 'bonus'; readonly area: string }
  | { readonly kind: 'daily' };

/** "m:ss" for a level clock in seconds. */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The level-complete card's line: which garden, how long, and any hints. */
export function completeLine(place: GardenPlace, seconds: number, hints: number, replay?: { readonly paid: boolean }): string {
  // A replay is shorter (no area) so the card's words keep their measured size even with the extra clause.
  if (replay) {
    const which = place.kind === 'main' ? `Garden ${place.index + 1} of ${place.total}, played again.` : 'Played again.';
    return replay.paid ? `${which} Solved in ${clockText(seconds)}.` : `${which} Replays pay again tomorrow.`;
  }
  const where = place.kind === 'main' ? `Garden ${place.index + 1} of ${place.total} in the ${place.area}.`
    : place.kind === 'daily' ? "Today's garden is glowing."
    : `A bonus garden in the ${place.area}.`;
  const help = hints === 0 ? '' : ` with ${hints} ${hints === 1 ? 'hint' : 'hints'}`;
  return `${where} Solved in ${clockText(seconds)}${help}.`;
}
