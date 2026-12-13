/**
 * What the home screen says (docs/plans/2026-11-28-home-screen.md; the island home's cases in
 * docs/plans/2026-12-11-island-home.md, assumption 7; the news line, docs/plans/2026-12-12-ui-critique.md
 * B2): the card's news line and the big button, from where the player is. Pure, so every case is
 * unit-tested, and short, so the line and the button never change size (the e2e test measures them
 * at 320 px).
 */

export type HomeStart =
  /** Never played: the first garden. */
  | { readonly kind: 'first' }
  /** A garden left unfinished, waiting as it was left (`at` is null for one off the chapters' path, a detour). */
  /** `garden` is the running number on the main path ("Back to garden 23"). */
  | { readonly kind: 'resume'; readonly at: { readonly chapter: number; readonly garden: number } | null; readonly word: string }
  /** A board left untouched mid-session (the board's home button): it waits behind, clock paused. */
  | { readonly kind: 'waiting'; readonly at: { readonly chapter: number; readonly garden: number } | null; readonly word: string }
  /** A chapter finished whose flight to the next stone hasn't been seen: it plays as the island opens. */
  | { readonly kind: 'unlock'; readonly chapter: number }
  /**
   * The next garden on the path. `arrived` names a new island the player has just reached (after the
   * first: its area, while none of its gardens glows yet).
   */
  | { readonly kind: 'next'; readonly chapter: number; readonly garden: number; readonly word: string; readonly arrived?: string }
  /** Every garden in the build is glowing; `daily` is today's garden on offer, if any. */
  | { readonly kind: 'finished'; readonly daily: DailyOffer };

/** Today's garden as the island offers it: a new one, the one left mid-play, or none. */
export type DailyOffer = 'new' | 'resume' | null;

export interface HomeWords {
  /**
   * The card's one news line, or null when there is no news (Q11: Pip speaks no words; the card
   * says only what has changed).
   */
  readonly news: string | null;
  /** The big button, and the smaller line under it. */
  readonly go: string;
  readonly sub: string;
  /** What the big button opens: the path, today's garden (at rest, B4), or nothing (disabled). */
  readonly action: 'go' | 'daily' | null;
}

/** Longest news line and button label (the layout is measured against these). */
export const HOME_LIMITS = { news: 24, go: 22, sub: 26 } as const;

export function homeWords(s: HomeStart): HomeWords {
  switch (s.kind) {
    case 'first':
      return { news: null, go: 'Light the first garden', sub: 'Easy · Chapter 1', action: 'go' };
    case 'resume':
    case 'waiting':
      return {
        news: null, action: 'go',
        go: s.at ? `Back to garden ${s.at.garden}` : 'Back to your garden', sub: s.at ? `${s.word} · Chapter ${s.at.chapter}` : s.word,
      };
    case 'unlock':
      // Continue serves the next garden on the path, which is the new chapter's first unless a parked
      // retry comes first (rare: chapters finish in order).
      return { news: `Chapter ${s.chapter} is glowing`, go: `Start chapter ${s.chapter + 1}`, sub: `Chapter ${s.chapter + 1} is opening`, action: 'go' };
    case 'next':
      return { news: s.arrived ? 'A new island!' : null, go: `Light garden ${s.garden}`, sub: `${s.word} · Chapter ${s.chapter}`, action: 'go' };
    case 'finished':
      // At rest (B4): today's garden is the main button while there is one to play; after it, the
      // button waits for tomorrow, disabled.
      return {
        news: 'Every garden glows',
        go: s.daily === 'resume' ? "Back to today's garden" : s.daily ? "Today's garden" : 'A new garden tomorrow',
        sub: s.daily ? 'A new one every day' : 'More gardens on the way',
        action: s.daily ? 'daily' : null,
      };
  }
}
