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
  { kind: 'unlock', chapter: 9 },
  { kind: 'next', chapter: 1, garden: 1, word: 'Easy', glowing: 0 },
  { kind: 'next', chapter: 1, garden: 2, word: 'Easy', glowing: 1 },
  { kind: 'next', chapter: 3, garden: 10, word: 'Expert', glowing: 129 },
  // The longest area names.
  { kind: 'next', chapter: 4, garden: 31, word: 'Medium', glowing: 30, arrived: 'Mushroom Glade' },
  { kind: 'next', chapter: 9, garden: 81, word: 'Medium', glowing: 80, arrived: 'Old Greenhouse' },
  { kind: 'finished' },
];

describe('home words', () => {
  it.each(STARTS.map((s) => [s.kind, s] as const))('%s: every line stays within the measured limits', (_k, s) => {
    const w = homeWords(s);
    expect(w.title.length).toBeLessThanOrEqual(HOME_LIMITS.title);
    expect(w.line.length).toBeLessThanOrEqual(HOME_LIMITS.line);
    expect(w.go.length).toBeLessThanOrEqual(HOME_LIMITS.go);
    expect(w.sub.length).toBeLessThanOrEqual(HOME_LIMITS.sub);
  });

  it('says where the button goes', () => {
    expect(homeWords({ kind: 'first' }).go).toBe('Light the first garden');
    expect(homeWords({ kind: 'resume', at: { chapter: 2, garden: 4 }, word: 'Medium' })).toMatchObject({ go: 'Back to garden 4', sub: 'Medium · Chapter 2' });
    // A detour garden has no place in a chapter: no borrowed number.
    expect(homeWords({ kind: 'resume', at: null, word: 'Hard' })).toMatchObject({ go: 'Back to your garden', sub: 'Hard' });
    expect(homeWords({ kind: 'next', chapter: 1, garden: 2, word: 'Easy', glowing: 1 }).line).toBe('Your first garden glows! Ready for more?');
    expect(homeWords({ kind: 'next', chapter: 1, garden: 3, word: 'Easy', glowing: 2 }).line).toBe('2 gardens are glowing. Ready for more?');
    // Played but nothing grown yet (a garden left for the map): never "0 gardens".
    expect(homeWords({ kind: 'next', chapter: 1, garden: 1, word: 'Easy', glowing: 0 }).line).toBe('Your first garden is still waiting for you.');
    // The first look at a new island, after its world flight.
    expect(homeWords({ kind: 'next', chapter: 4, garden: 31, word: 'Medium', glowing: 30, arrived: 'Orchard' }))
      .toMatchObject({ title: 'A new island!', line: "The Orchard's gardens are waiting.", go: 'Light garden 31' });
    expect(homeWords({ kind: 'unlock', chapter: 1 })).toMatchObject({ go: 'Start chapter 2', sub: 'Chapter 2 is opening' });
    // A board left waiting mid-session reads as one left at launch: back to the same garden.
    expect(homeWords({ kind: 'waiting', at: { chapter: 1, garden: 3 }, word: 'Easy' })).toMatchObject({ title: 'Welcome back!', go: 'Back to garden 3', sub: 'Easy · Chapter 1' });
    expect(homeWords({ kind: 'finished' })).toMatchObject({ go: 'Every garden glows', sub: 'More gardens on the way' });
  });
});
