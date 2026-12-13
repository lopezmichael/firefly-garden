import { describe, expect, it } from 'vitest';
import { EVENT_SCHEMA_VERSION, validateEvent, type AnalyticsEvent } from '../src/index.ts';

const base = { v: EVENT_SCHEMA_VERSION, install: '3f9a1c0e7b2d4a55', at: 1_800_000_000_000, session: 3 } as const;

describe('validateEvent', () => {
  const good: AnalyticsEvent[] = [
    { ...base, type: 'session_start', platform: 'poki', coins: 60 },
    { ...base, type: 'session_end', seconds: 742 },
    { ...base, type: 'level_start', level: 'c02-l04', reason: 'breather-after-quit', attempt: 1 },
    { ...base, type: 'level_end', level: 'c02-l04', reason: 'main', attempt: 2, outcome: 'solved', seconds: 88.5, placements: 9, undos: 2, restarts: 0, hints: 1 },
    { ...base, type: 'hint', level: 'c02-l04', source: 'bank', step: 6 },
    { ...base, type: 'ad', kind: 'rewarded', completed: true, seconds: 31 },
    { ...base, type: 'coins', delta: -30, balance: 40, why: 'hint' },
    { ...base, type: 'continue', level: 'c02-l04', choice: 'next', seconds: 2.4 },
    { ...base, type: 'offer', kind: 'garden-doubler', choice: 'watch' },
    { ...base, type: 'offer', kind: 'chapter-doubler', choice: 'decline' },
    { ...base, type: 'daily', level: 'd-041', outcome: 'quit' },
    { ...base, type: 'build', island: 'rose-bed', spot: 'bed-1', piece: 'rose-bed', price: 45, balance: 12 },
    { ...base, type: 'build', island: 'rose-bed', spot: 'bed-1', piece: 'bloom-bed', price: 0, balance: 12 },
    { ...base, type: 'level_start', level: 'd-041', reason: 'daily', attempt: 1 },
  ];

  it.each(good.map((e) => [e.type, e] as const))('accepts a well-formed %s', (_t, e) => {
    expect(validateEvent(e)).toEqual([]);
  });

  it.each([
    ['not an object', 'x', /not an object/],
    ['a wrong version', { ...good[0], v: 2 }, /v must be/],
    ['an unknown type', { ...base, type: 'level_won' }, /unknown event type/],
    ['an unknown offer', { ...base, type: 'offer', kind: 'free-coins', choice: 'watch' }, /kind must be/],
    ['an unknown offer choice', { ...base, type: 'offer', kind: 'garden-doubler', choice: 'maybe' }, /choice must be/],
    ['a build with a negative price', { ...base, type: 'build', island: 'rose-bed', spot: 'bed-1', piece: 'rose-bed', price: -5, balance: 1 }, /price must be/],
    ['a build with markup in its spot', { ...base, type: 'build', island: 'rose-bed', spot: '<b>', piece: 'rose-bed', price: 5, balance: 1 }, /spot must be/],
    ['an unknown daily outcome', { ...base, type: 'daily', level: 'd-041', outcome: 'skipped' }, /outcome must be/],
    ['an unknown continue choice', { ...base, type: 'continue', level: 'c02-l04', choice: 'skip', seconds: 1 }, /choice must be/],
    ['a negative count', { ...good[3], undos: -1 }, /undos must be a count/],
    ['an infinite duration', { ...good[1], seconds: Infinity }, /seconds must be seconds/],
    ['an unknown policy reason', { ...good[2], reason: 'bonus' }, /reason must be/],
    ['a huge install id', { ...good[0], install: 'a'.repeat(65) }, /install must be/],
    ['a non-random install id', { ...good[0], install: 'jane.doe@example.com' }, /install must be/],
    ['an install id of only dashes', { ...good[0], install: '-'.repeat(20) }, /install must be/],
    ['an extra field', { ...good[1], email: 'x' }, /unknown field "email"/],
    ['a timestamp far in the future', { ...good[1], at: 9e15 }, /at must be/],
    ['a missing outcome', { ...good[3], outcome: undefined }, /outcome must be/],
    ['a type that names a built-in', { ...base, type: 'constructor' }, /unknown event type/],
    ['a __proto__ type', { ...base, type: '__proto__' }, /unknown event type/],
  ])('rejects %s', (_name, e, pattern) => {
    expect(validateEvent(e).join('\n')).toMatch(pattern);
  });

  it('rejects unknown level ids when given the shipped list', () => {
    const levels = new Set(['c02-l04']);
    expect(validateEvent(good[2], { levels })).toEqual([]);
    expect(validateEvent({ ...good[2], level: 'made-up' }, { levels }).join()).toMatch(/known level id/);
  });
});
