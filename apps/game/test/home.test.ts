import { describe, expect, it } from 'vitest';
import { HOME_LIMITS, homeWords } from '../src/state/home.ts';
import type { HomeStart } from '../src/state/home.ts';

const STARTS: HomeStart[] = [
  { kind: 'first' },
  { kind: 'resume', at: { chapter: 2, garden: 4 }, word: 'Medium' },
  { kind: 'resume', at: null, word: 'Expert' },
  { kind: 'waiting', at: { chapter: 1, garden: 3 }, word: 'Easy' },
  { kind: 'waiting', at: null, word: 'Hard' },
  { kind: 'unlock', chapter: 1 },
  { kind: 'unlock', chapter: 19 },
  { kind: 'next', chapter: 1, garden: 1, word: 'Easy' },
  { kind: 'next', chapter: 3, garden: 210, word: 'Expert' },
  // The longest area names.
  { kind: 'next', chapter: 4, garden: 31, word: 'Medium', arrived: 'Mushroom Glade' },
  { kind: 'next', chapter: 9, garden: 81, word: 'Medium', arrived: 'Old Greenhouse' },
  { kind: 'finished', daily: 'new' },
  { kind: 'finished', daily: 'resume' },
  { kind: 'finished', daily: null },
];

describe('home words', () => {
  it.each(STARTS.map((s) => [s.kind, s] as const))('%s: every line stays within the measured limits', (_k, s) => {
    const w = homeWords(s);
    expect((w.news ?? '').length).toBeLessThanOrEqual(HOME_LIMITS.news);
    expect(w.go.length).toBeLessThanOrEqual(HOME_LIMITS.go);
    expect(w.sub.length).toBeLessThanOrEqual(HOME_LIMITS.sub);
  });

  it('says where the button goes', () => {
    expect(homeWords({ kind: 'first' })).toMatchObject({ go: 'Light the first garden', action: 'go' });
    expect(homeWords({ kind: 'resume', at: { chapter: 2, garden: 4 }, word: 'Medium' })).toMatchObject({ go: 'Back to garden 4', sub: 'Medium · Chapter 2' });
    // A detour garden has no place in a chapter: no borrowed number.
    expect(homeWords({ kind: 'resume', at: null, word: 'Hard' })).toMatchObject({ go: 'Back to your garden', sub: 'Hard' });
    expect(homeWords({ kind: 'unlock', chapter: 1 })).toMatchObject({ go: 'Start chapter 2', sub: 'Chapter 2 is opening' });
    // A board left waiting mid-session reads as one left at launch: back to the same garden.
    expect(homeWords({ kind: 'waiting', at: { chapter: 1, garden: 3 }, word: 'Easy' })).toMatchObject({ go: 'Back to garden 3', sub: 'Easy · Chapter 1' });
  });

  it('greets nobody: only news gets a line (B2)', () => {
    for (const s of STARTS.filter((s) => s.kind === 'first' || s.kind === 'resume' || s.kind === 'waiting')) expect(homeWords(s).news).toBeNull();
    expect(homeWords({ kind: 'next', chapter: 1, garden: 2, word: 'Easy' }).news).toBeNull();
    // The first look at a new island, after its world flight.
    expect(homeWords({ kind: 'next', chapter: 4, garden: 31, word: 'Medium', arrived: 'Orchard' }))
      .toMatchObject({ news: 'A new island!', go: 'Light garden 31' });
    expect(homeWords({ kind: 'unlock', chapter: 3 }).news).toBe('Chapter 3 is glowing');
    expect(homeWords({ kind: 'finished', daily: null }).news).toBe('Every garden glows');
  });

  it('at rest, the main button is today\'s garden, then tomorrow\'s (B4)', () => {
    expect(homeWords({ kind: 'finished', daily: 'new' })).toMatchObject({ go: "Today's garden", sub: 'A new one every day', action: 'daily' });
    expect(homeWords({ kind: 'finished', daily: 'resume' })).toMatchObject({ go: "Back to today's garden" });
    expect(homeWords({ kind: 'finished', daily: null })).toMatchObject({ go: 'A new garden tomorrow', sub: 'More gardens on the way', action: null });
  });
});
