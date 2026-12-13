import { hasMushrooms } from '@firefly/core';
import type { Board, Evaluation, Pieces, TechniqueId } from '@firefly/core';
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
  /** `again`: the same pointing hint asked for again on the same board (shown free, said another way). */
  | { readonly kind: 'hint'; readonly hint: ShownHint; readonly again?: boolean }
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

/**
 * A pointing hint asked for again: the same ring, said another way and more concretely, so the
 * button never seems to do nothing. It still never names the firefly's tile (hints never place).
 */
export const POINT_AGAIN: Readonly<Record<TechniqueId, string>> = {
  'T1-needs-all': 'Count its open tiles, diagonals too. Each one needs a firefly.',
  'T2-bush-room': 'Try each way to fit its fireflies. One tile is in every way.',
  'T1-satisfied': 'Its dots are all gold, so every tile around it stays empty.',
  'T3-overlap': 'Compare what each bush still needs. Their shared tiles decide it.',
  'T2-one-source': 'Only one tile can send light here. That tile needs a firefly.',
  'T4-lookahead': 'Leave one tile empty and play on. If it breaks, it needs a firefly.',
  'T5-trial': 'Place one, play on a few moves. If it breaks, undo and try another.',
  'T1-count-complete': 'The jar is empty: every tile still open stays empty.',
  'T3-count-bound': 'Add up what each bush and dark tile needs. It uses every firefly.',
};
/**
 * The headings and closer looks worded for a mushroom or for both pieces (the hint's `pieces`);
 * every other one is `POINT_TITLES`' or `POINT_AGAIN`'.
 */
const TITLE_BY_PIECES: Readonly<Record<Exclude<Pieces, 'bush'>, Partial<Record<TechniqueId, string>>>> = {
  mushroom: {
    'T1-needs-all': 'Look at this mushroom',
    'T2-bush-room': 'Look at this mushroom',
    'T1-satisfied': 'Look at this mushroom',
    'T3-overlap': 'Look at these two mushrooms',
  },
  mixed: { 'T3-overlap': 'Look at this pair' },
};
const AGAIN_BY_PIECES: Readonly<Record<Exclude<Pieces, 'bush'>, Partial<Record<TechniqueId, string>>>> = {
  mushroom: {
    'T1-needs-all': 'Count its open side tiles, not diagonals. Each one needs a firefly.',
    'T1-satisfied': 'Its dots are all gold, so its side tiles stay empty.',
    'T3-overlap': 'Compare what each still needs. Their shared tiles decide it.',
  },
  mixed: {
    'T3-overlap': 'Compare what each still needs. Their shared tiles decide it.',
    'T3-count-bound': 'Add up what every piece and dark tile needs. It uses every firefly.',
  },
};
const byPieces = (table: typeof TITLE_BY_PIECES, pieces: Pieces, technique: TechniqueId): string | undefined =>
  pieces === 'bush' ? undefined : table[pieces][technique];

/** The same, for a pointing hint with no technique (the grader was stuck). */
export const POINT_AGAIN_STUCK = 'Look for a dark tile that only one spot can light.';

/**
 * `board`: the garden, so a line about its pieces names its mushrooms too.
 * `jarLeft`: fireflies still in the jar (an empty jar on an unsolved board gets its own line).
 */
/** The board lines that name a garden's pieces: a garden of bushes, or one with mushrooms too. */
const GARDEN_LINES = {
  bushes: {
    conflict: 'Fireflies in the same row or column need a bush between them.',
    firstMove: 'Tap a tile to send out a firefly. Bush dots fill as fireflies land.',
    dark: 'A bush blooms when all its dots are gold.',
    lit: 'Now make each bush match its number.',
  },
  mushrooms: {
    conflict: 'Fireflies in one row or column need a bush or mushroom between them.',
    firstMove: 'Tap a tile to send out a firefly. The dots fill as fireflies land.',
    dark: 'Each bush and mushroom is done when all its dots are gold.',
    lit: 'Now make each bush and mushroom match its number.',
  },
} as const;

export function boardStatus(ev: Evaluation, board: Pick<Board, 'kind' | 'numbered'>, firstMove: boolean, coinsPerSolve: number, jarLeft = 1): StatusText {
  const lines = GARDEN_LINES[hasMushrooms(board) ? 'mushrooms' : 'bushes'];
  if (ev.solved) return { title: 'The garden is glowing!', sub: coinsPerSolve > 0 ? `Solved · +${coinsPerSolve} coins` : 'Solved', tone: 'solved' };
  if (ev.conflicts.length > 0) return { title: 'Fireflies can see each other', sub: lines.conflict, tone: 'warn' };
  const over = ev.bushes.filter((b) => b.state === 'over');
  // Only mushrooms over: the mushroom's words (a bush's otherwise, as the hint that lifts one says).
  if (over.length > 0 && over.every((b) => board.kind[b.cell] === 'mushroom')) {
    return { title: 'A mushroom has too many', sub: "Only its side tiles count. Its number turns pink when it's over.", tone: 'warn' };
  }
  if (over.length > 0) {
    return { title: 'A bush has too many fireflies', sub: "Diagonals count too. Its number turns pink when it's over.", tone: 'warn' };
  }
  if (jarLeft === 0) {
    return { title: 'The garden isn\u2019t glowing yet', sub: 'Every firefly is out. Call one back and try another spot.', tone: 'plain' };
  }
  if (ev.unlit > 0) {
    return {
      title: `${ev.unlit} path ${ev.unlit === 1 ? 'tile' : 'tiles'} still dark`,
      sub: firstMove ? lines.firstMove : lines.dark,
      tone: 'plain',
    };
  }
  return { title: 'Every path is lit', sub: lines.lit, tone: 'plain' };
}

/** Words for a notice. */
export function noticeStatus(n: Notice): StatusText {
  switch (n.kind) {
    case 'locked':
      return { title: 'Hint fireflies stay put', sub: "A hint firefly is always right, so it's locked in place.", tone: 'glow' };
    case 'no-hints':
      return { title: 'No hints left here', sub: 'This garden\u2019s hints are used. The X marks you have stay.', tone: 'plain' };
    case 'tip-hold':
      return { title: 'Mark your own X', sub: 'Hold a tile, or right-click, to mark an X. Hold again to clear it.', tone: 'glow' };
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
      // A lifted firefly is help, not a telling-off: it flew home, and its tile keeps an X.
      if (h.kind === 'remove') return { title: 'That one flew home', sub: h.reason, tone: 'glow' };
      if (h.kind === 'wrong-x') return { title: 'No firefly on this tile', sub: h.reason, tone: 'glow' };
      if (h.kind === 'cross') {
        // Worded for the lead reason's own tiles (the ringed ones), so title and line agree.
        const n = h.parts[0]?.cells.length ?? h.cells.length;
        return { title: n === 1 ? 'No firefly on this tile' : 'No fireflies on these tiles', sub: h.reason, tone: 'glow' };
      }
      if (n.again) {
        const sub = h.technique === null ? POINT_AGAIN_STUCK : byPieces(AGAIN_BY_PIECES, h.pieces, h.technique) ?? POINT_AGAIN[h.technique];
        return { title: 'Same hint, a closer look', sub, tone: 'glow' };
      }
      const title = h.technique === null ? 'Look around here' : byPieces(TITLE_BY_PIECES, h.pieces, h.technique) ?? POINT_TITLES[h.technique];
      return { title, sub: h.reason, tone: 'glow' };
    }
  }
}

/**
 * The very first garden, before the first move: the goal, then the action (flow plan C). Later
 * gardens open with the plain line from `boardStatus`.
 */
export const FIRST_GARDEN: StatusText = {
  title: 'Light up every dark path',
  // The eight-neighbour rule in words from the first move (the playtest: shown, never said).
  sub: 'Tap a tile to send out a firefly. A bush counts all 8 tiles around it.',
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
  return { title: 'Every garden is glowing!', sub: 'You lit every garden so far. More gardens are on the way.', tone: 'solved' };
}

/** Share of path tiles that need light and have it, 0 to 100. */
export function litPercent(ev: Evaluation, needsLight: number): number {
  if (needsLight === 0) return 100;
  return Math.round(((needsLight - ev.unlit) / needsLight) * 100);
}

/** Where a solved garden sits: its place in a chapter, a bonus (reserve) garden in an area, or the day's garden. */
export type GardenPlace =
  | { readonly kind: 'main'; readonly chapter: number; readonly index: number; readonly total: number; readonly area: string }
  | { readonly kind: 'bonus'; readonly area: string }
  | { readonly kind: 'daily' };

/** The complete card's title: the garden's running number on the main path, when it has one, or the day's garden. */
export function completeTitle(number: number | 'daily' | null): string {
  if (number === 'daily') return "Today's garden is glowing!";
  return number === null ? 'The garden is glowing!' : `Garden ${number} is glowing!`;
}

/**
 * The garden screen's heading and its place line: "Garden 23", then "Chapter 3 · 3 of 10" where
 * the row has room (`chapter` is the part narrow phones drop) and "3 of 10" where it doesn't.
 */
export function gardenHeading(place: { readonly number: number; readonly chapter: number; readonly index: number; readonly total: number } | null): {
  readonly title: string; readonly chapter: string; readonly label: string; readonly spoken: string;
} {
  if (!place) return { title: 'Bonus garden', chapter: '', label: 'Bonus', spoken: 'Bonus garden' };
  return {
    title: `Garden ${place.number}`,
    chapter: `Chapter ${place.chapter} · `,
    label: `${place.index + 1} of ${place.total}`,
    spoken: `Garden ${place.number}: chapter ${place.chapter}, garden ${place.index + 1} of ${place.total}`,
  };
}

/** "m:ss" for a level clock in seconds. */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * The level-complete card's line: which garden, how long, and any hints. Its title carries the
 * garden's running number ("Garden 23 is glowing!", `completeTitle`), so the line gives its place
 * in the chapter.
 */
export function completeLine(place: GardenPlace, seconds: number, hints: number): string {
  // The day's garden is named by its title alone, so its line is just the time.
  const where = place.kind === 'main'
    ? `Chapter ${place.chapter}, garden ${place.index + 1} of ${place.total}. `
    : place.kind === 'daily' ? ''
    : `A bonus garden in the ${place.area}. `;
  const help = hints === 0 ? '' : ` with ${hints} ${hints === 1 ? 'hint' : 'hints'}`;
  return `${where}Solved in ${clockText(seconds)}${help}.`;
}
