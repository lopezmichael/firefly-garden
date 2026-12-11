/**
 * Calendar days for the return coins (docs/plans/2026-12-11-return-coins.md): the player's local
 * day as `YYYY-MM-DD`, compared only as "later than the one saved". Pure, so every case is tested.
 */

/** A day: `YYYY-MM-DD`. Strings of this shape sort in calendar order. */
export type Day = string;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The local calendar day of `now` (ms since the epoch). */
export function localDay(now: number): Day {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whether `v` is a real calendar day in the shape `YYYY-MM-DD` (2026-02-30 is not). */
export function isDay(v: unknown): v is Day {
  if (typeof v !== 'string') return false;
  const m = DAY.exec(v);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < 2000 || y > 9999 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/** Whether `day` is later than `than` (a missing `than` is earlier than every day). */
export function isLater(day: Day, than: Day | null): boolean {
  return than === null || day > than;
}

/** `day` moved by `n` days (a real day in, a real day out). */
export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + n));
  const pad = (k: number) => String(k).padStart(2, '0');
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** The day the daily pack counts from: day 0 plays its first garden. */
export const DAILY_EPOCH: Day = '2026-01-01';

/**
 * Which of `size` daily gardens plays on `day`: the days since `DAILY_EPOCH`, wrapped around the pack
 * (days before it wrap backwards), so every player gets the same garden on the same day.
 */
export function dailyIndex(day: Day, size: number): number {
  const ms = (d: Day) => {
    const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, dd);
  };
  const n = Math.round((ms(day) - ms(DAILY_EPOCH)) / 86_400_000);
  return ((n % size) + size) % size;
}

/** How far past today a saved day may be before it reads as a broken clock, not a moved-back one. */
export const MAX_DAYS_AHEAD = 30;

/**
 * The welcome-back gift: given the first time the game opens on a day later than the last gift's.
 * A new save starts its day without one (the starting coins are its gift). A clock moved back pays
 * nothing until the saved day has passed, unless the saved day is over `MAX_DAYS_AHEAD` away: a clock
 * that was badly wrong once must not hold the gift back for years. That one resets, without a gift.
 */
export function welcomeGift(giftDay: Day | null, today: Day): { readonly gift: boolean; readonly giftDay: Day } {
  if (giftDay === null || giftDay > addDays(today, MAX_DAYS_AHEAD)) return { gift: false, giftDay: today };
  return isLater(today, giftDay) ? { gift: true, giftDay: today } : { gift: false, giftDay };
}

/** Replays paid on one day (return-coins plan, 2). */
export interface ReplayCount {
  readonly day: Day;
  readonly count: number;
}

/**
 * A replay's pay: `amount` while fewer than `cap` replays were paid today, else nothing. Returns the
 * day's new count (a new day starts from zero; a clock moved back keeps the saved day's count).
 */
export function replayPay(saved: ReplayCount | null, today: Day, amount: number, cap: number): { readonly pay: number; readonly count: ReplayCount } {
  // A saved day far ahead is a broken clock (as for the gift): it starts afresh rather than block replays for years.
  const sameDay = saved !== null && !isLater(today, saved.day) && saved.day <= addDays(today, MAX_DAYS_AHEAD);
  const used = sameDay ? saved.count : 0;
  const day = sameDay ? saved.day : today;
  if (amount <= 0 || used >= cap) return { pay: 0, count: { day, count: used } };
  return { pay: amount, count: { day, count: used + 1 } };
}
