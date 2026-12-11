import { describe, expect, it } from 'vitest';
import { addDays, dailyIndex, isDay, isLater, localDay, MAX_DAYS_AHEAD, replayPay, welcomeGift } from '../src/state/days.ts';

describe('days', () => {
  it('writes the local calendar day', () => {
    expect(localDay(new Date(2026, 11, 11, 23, 59).getTime())).toBe('2026-12-11');
    expect(localDay(new Date(2027, 0, 2, 0, 1).getTime())).toBe('2027-01-02');
  });

  it('accepts only real days in the YYYY-MM-DD shape', () => {
    for (const d of ['2026-12-11', '2028-02-29', '2026-01-31']) expect(isDay(d)).toBe(true);
    for (const d of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-01', ' 2026-01-01', '1999-01-01', 20261211, null, {}, '2026-12-11T00:00'])
      expect(isDay(d)).toBe(false);
  });

  it('orders days', () => {
    expect(isLater('2026-12-12', '2026-12-11')).toBe(true);
    expect(isLater('2026-12-11', '2026-12-11')).toBe(false);
    expect(isLater('2027-01-01', '2026-12-31')).toBe(true);
    expect(isLater('2026-12-11', null)).toBe(true);
  });

  it('gifts once on a later day, never on the first day, the same day or after a clock moved back', () => {
    expect(welcomeGift(null, '2026-12-11')).toEqual({ gift: false, giftDay: '2026-12-11' });
    expect(welcomeGift('2026-12-11', '2026-12-11')).toEqual({ gift: false, giftDay: '2026-12-11' });
    expect(welcomeGift('2026-12-11', '2026-12-12')).toEqual({ gift: true, giftDay: '2026-12-12' });
    expect(welcomeGift('2026-12-11', '2026-12-10')).toEqual({ gift: false, giftDay: '2026-12-11' });
    // A saved day far ahead (a clock that was badly wrong) resets without a gift instead of waiting years.
    expect(welcomeGift(addDays('2026-12-10', MAX_DAYS_AHEAD), '2026-12-10').gift).toBe(false);
    expect(welcomeGift(addDays('2026-12-10', MAX_DAYS_AHEAD), '2026-12-10').giftDay).toBe(addDays('2026-12-10', MAX_DAYS_AHEAD));
    expect(welcomeGift('2031-01-01', '2026-12-10')).toEqual({ gift: false, giftDay: '2026-12-10' });
  });

  it('moves days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-11', 30)).toBe('2027-01-10');
  });

  it('pays replays up to the day\'s cap, starting again the next day', () => {
    let saved: Parameters<typeof replayPay>[0] = null;
    const pays: number[] = [];
    for (let k = 0; k < 12; k++) {
      const r = replayPay(saved, '2026-12-11', 3, 10);
      pays.push(r.pay);
      saved = r.count;
    }
    expect(pays).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0]);
    expect(saved).toEqual({ day: '2026-12-11', count: 10 });
    expect(replayPay(saved, '2026-12-12', 3, 10)).toEqual({ pay: 3, count: { day: '2026-12-12', count: 1 } });
    // A clock moved back keeps the saved day's count: no fresh allowance.
    expect(replayPay(saved, '2026-12-10', 3, 10)).toEqual({ pay: 0, count: { day: '2026-12-11', count: 10 } });
    expect(replayPay({ day: '2031-01-01', count: 10 }, '2026-12-10', 3, 10)).toEqual({ pay: 3, count: { day: '2026-12-10', count: 1 } });
  });

  it('picks the daily garden by date: day n since 2026-01-01 plays garden n, round the pack', () => {
    expect(dailyIndex('2026-01-01', 366)).toBe(0);
    expect(dailyIndex('2026-01-02', 366)).toBe(1);
    expect(dailyIndex('2026-12-31', 366)).toBe(364);
    expect(dailyIndex('2027-01-01', 366)).toBe(365);
    expect(dailyIndex('2027-01-02', 366)).toBe(0);
    // Leap days and days before the start count too, and every day lands inside the pack.
    expect(dailyIndex('2028-03-01', 366) - dailyIndex('2028-02-28', 366)).toBe(2);
    expect(dailyIndex('2025-12-31', 366)).toBe(365);
    for (const d of ['2000-01-01', '2026-03-29', '2026-10-25', '9999-12-31']) {
      const n = dailyIndex(d, 366);
      expect(Number.isInteger(n) && n >= 0 && n < 366, d).toBe(true);
    }
    // Consecutive days never repeat a garden within the pack's length (the clock change days included).
    const seen = new Set<number>();
    for (let k = 0; k < 366; k++) seen.add(dailyIndex(addDays('2026-03-01', k), 366));
    expect(seen.size).toBe(366);
  });
});
