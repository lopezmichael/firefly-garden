/**
 * The building economy's simulation (docs/plans/2026-12-11-building-economy.md): simulated players
 * play day by day through a run of gardens, earning coins from every source the economy has, and
 * spend them on each island's catalog of pieces. It answers whether building is "a little hard,
 * not too hard": a first piece within three gardens, about half of all players finishing an island
 * by the end of its own gardens, nobody finishing one on the main path alone, and coins never
 * piling up. Pure and seeded; amounts come from `PLAYER_CONFIG.economy`, habits from
 * `PLAYER_CONFIG.building`.
 *
 * Players who quit are not modelled: these numbers describe players who keep playing (the hint
 * simulator in players.ts covers churn).
 */

import { PLAYER_CONFIG, solvePay } from './players.ts';
import type { Economy, Habits, PlayerProfile } from './players.ts';
import { createRng, deriveSeed } from './rng.ts';
import type { Rng } from './rng.ts';

/** One garden of the main path, in order. */
export interface BuildGarden {
  /** Its island (area), counted from 0 in play order. */
  readonly island: number;
  /** Its chapter within the island, counted from 0. */
  readonly chapter: number;
  readonly tier: number;
  /** Its estimated solve time for a fluent player. */
  readonly seconds: number;
}

export type PieceBand = 'restore' | 'grow' | 'wonder';

/** A piece of an island's catalog: its price, and the main-path progress (gardens solved) it unlocks at. */
export interface Piece {
  readonly island: number;
  readonly unlockAt: number;
  readonly price: number;
  readonly band: PieceBand;
}

export type CoinSource = 'clean' | 'start' | 'solve' | 'chapter' | 'leaf' | 'daily' | 'welcome' | 'replay' | 'doubler' | 'chapterDoubler';

export interface Earning {
  readonly day: number;
  /** Main-path gardens solved when this was earned. */
  readonly progress: number;
  readonly coins: number;
  readonly source: CoinSource;
}

export interface BuildRun {
  readonly profile: string;
  readonly earnings: readonly Earning[];
  /** Day each island's last garden was solved (Infinity if never within the horizon). */
  readonly islandDoneDay: readonly number[];
  /** Seconds of play when each island's last garden was solved. */
  readonly islandDoneSeconds: readonly number[];
  readonly totalSeconds: number;
}

export interface BuyResult {
  /** Progress (gardens solved) when the player first bought anything (Infinity: never). */
  readonly firstPurchase: number;
  /** Whether each island's set was complete when its own last garden was solved, and when the next island's was. */
  readonly builtByOwnEnd: readonly boolean[];
  readonly builtByNextEnd: readonly boolean[];
  /** Whether each island's restore pieces were all bought by its own end. */
  readonly restoredByOwnEnd: readonly boolean[];
  /** Coins held when each island's last garden was solved. */
  readonly heldAtEnd: readonly number[];
  /** Coins held at that moment while some of that island's pieces were still unbought. */
  readonly idleAtEnd: readonly number[];
}

const islandCount = (gardens: readonly BuildGarden[]): number => gardens.reduce((m, g) => Math.max(m, g.island + 1), 0);
/** Index of the last garden of each island. */
export const islandEnds = (gardens: readonly BuildGarden[]): number[] =>
  Array.from({ length: islandCount(gardens) }, (_, i) => gardens.reduce((last, g, k) => (g.island === i ? k : last), -1));
/** Main-path progress at which chapter `c` of island `i` starts. */
export const chapterStart = (gardens: readonly BuildGarden[], i: number, c: number): number => gardens.findIndex((g) => g.island === i && g.chapter === c);

/** Coins from the main path alone, per island: the start (first island), garden pay and chapter bonuses. */
export function mainPathPay(gardens: readonly BuildGarden[], economy: Economy = PLAYER_CONFIG.economy): number[] {
  return Array.from({ length: islandCount(gardens) }, (_, i) => {
    let s = i === 0 ? economy.startingCoins : 0;
    gardens.forEach((g, k) => {
      if (g.island !== i) return;
      s += solvePay(economy, g.tier);
      const after = gardens[k + 1];
      if (!after || after.chapter !== g.chapter || after.island !== g.island) s += economy.chapterBonus ?? 0;
    });
    return s;
  });
}

/**
 * One player's coins, day by day, through the gardens. With `extras` false the player takes only
 * the main path's coins (start, gardens, chapter bonuses): the "no extras" check.
 */
export function playBuilder(gardens: readonly BuildGarden[], profile: PlayerProfile, habits: Habits, rng: Rng, extras: boolean, economy: Economy = PLAYER_CONFIG.economy): BuildRun {
  const cfg = PLAYER_CONFIG.building;
  const r = () => rng.next();
  const [s0, s1] = cfg.habitSpread;
  const draw = (): number => s0 + r() * (s1 - s0);
  const minutes = habits.minutes * (0.6 + r() * 0.8);
  const dailyRate = extras ? Math.min(1, habits.daily * draw()) : 0;
  const replaysPerDay = extras ? Math.round(habits.replays * draw()) : 0;
  const adTake = extras ? Math.min(1, profile.adWillingness * habits.adTake * draw()) : 0;
  const islands = islandCount(gardens);
  // Gardens in the first chapter: the daily garden is offered once they are all solved.
  const firstChapter = gardens.filter((g) => g.island === gardens[0]?.island && g.chapter === gardens[0]?.chapter).length;
  const leaf = economy.leaf ?? 0, chapterBonus = economy.chapterBonus ?? 0;
  const replayCap = economy.replayCap ?? 0, doublerEvery = economy.doublerEvery ?? 0;
  const earnings: Earning[] = [{ day: 0, progress: 0, coins: economy.startingCoins, source: 'start' }];
  const islandDoneDay = Array<number>(islands).fill(Infinity);
  const islandDoneSeconds = Array<number>(islands).fill(Infinity);
  let next = 0, total = 0, lastDoubled = -10;
  // Whether every garden of the chapter so far earned its leaf.
  let clean = true;
  for (let day = 1; day <= cfg.days && next < gardens.length; day++) {
    if (r() > habits.daysPerWeek / 7) continue;
    let budget = minutes * 60 * (0.7 + r() * 0.6);
    const startedAt = next;
    const earn = (coins: number, source: CoinSource): void => {
      if (coins > 0) earnings.push({ day, progress: next, coins, source });
    };
    if (extras) earn(economy.welcome ?? 0, 'welcome');
    // The daily garden is offered once the first chapter is finished (return-coins plan, 3).
    const daily = r() < dailyRate;
    if (daily && next >= firstChapter) {
      earn(economy.daily ?? 0, 'daily');
      budget -= cfg.dailySeconds * profile.speed;
      total += cfg.dailySeconds * profile.speed;
    }
    const replays = Math.min(replayCap, replaysPerDay);
    const replayTime = replays * cfg.replaySeconds * profile.speed;
    budget -= replayTime;
    while (budget > 0 && next < gardens.length) {
      const g = gardens[next]!;
      const gap = g.tier - profile.skill;
      const t = g.seconds * profile.speed * (gap > 0 ? 1 + gap * cfg.stretchPerTier : 1) * (0.7 + r() * 0.7) + cfg.transitionSeconds;
      budget -= t;
      total += t;
      const pay = solvePay(economy, g.tier);
      next++;
      earn(pay, 'solve');
      const leafed = extras && r() < (cfg.leafChance[Math.max(0, Math.min(2, gap))] ?? 0);
      if (leafed) earn(leaf, 'leaf');
      else clean = false;
      // The doubler doubles the whole garden's coins, the leaf included (decision 13).
      if (extras && doublerEvery > 0 && next % doublerEvery === 0 && next - lastDoubled > 1 && r() < adTake) {
        earn(pay + (leafed ? leaf : 0), 'doubler');
        lastDoubled = next;
      }
      const after = gardens[next];
      if (!after || after.chapter !== g.chapter || after.island !== g.island) {
        earn(chapterBonus, 'chapter');
        if (extras && clean) earn(economy.cleanChapter ?? 0, 'clean');
        clean = true;
        if (extras && r() < adTake) earn(chapterBonus, 'chapterDoubler');
      }
      if (!after || after.island !== g.island) {
        islandDoneDay[g.island] = day;
        islandDoneSeconds[g.island] = total;
      }
    }
    // A day that finished the first chapter can still play its daily, after the gardens.
    if (daily && startedAt < firstChapter && next >= firstChapter) {
      earn(economy.daily ?? 0, 'daily');
      total += cfg.dailySeconds * profile.speed;
    }
    if (replays > 0 && next > 1) for (let k = 0; k < replays; k++) earn(economy.replay ?? 0, 'replay');
    total += replayTime;
  }
  return { profile: profile.id, earnings, islandDoneDay, islandDoneSeconds, totalSeconds: total };
}

const BAND_ORDER: Readonly<Record<PieceBand, number>> = { restore: 0, grow: 1, wonder: 2 };

/**
 * Spends a run's coins on the catalog as soon as it can: the oldest island first, restore pieces,
 * then the cheapest grow piece, then wonders, so a wonder is what a player saves for.
 */
export function buyPieces(gardens: readonly BuildGarden[], run: BuildRun, pieces: readonly Piece[]): BuyResult {
  const islands = islandCount(gardens), ends = islandEnds(gardens);
  const left = [...pieces].sort((a, b) => a.island - b.island || BAND_ORDER[a.band] - BAND_ORDER[b.band] || a.price - b.price);
  const remaining = Array<number>(islands).fill(0);
  const restoreLeft = Array<number>(islands).fill(0);
  for (const p of pieces) {
    remaining[p.island]!++;
    if (p.band === 'restore') restoreLeft[p.island]!++;
  }
  let coins = 0, first = Infinity;
  const builtAt = Array<number>(islands).fill(Infinity);
  const restoredAt = restoreLeft.map((n) => (n === 0 ? 0 : Infinity));
  const heldAtEnd = Array<number>(islands).fill(0);
  const idleAtEnd = Array<number>(islands).fill(0);
  const ended = Array<boolean>(islands).fill(false);
  const earnings = run.earnings;
  for (let n = 0; n < earnings.length; n++) {
    const e = earnings[n]!;
    coins += e.coins;
    let bought = true;
    while (bought) {
      bought = false;
      for (let k = 0; k < left.length; k++) {
        const p = left[k]!;
        if (p.unlockAt > e.progress) continue;
        if (p.price > coins) {
          if (p.band === 'wonder' || p.band === 'restore') break; // save up for it rather than skip past
          continue;
        }
        coins -= p.price;
        left.splice(k, 1);
        if (first === Infinity) first = e.progress;
        if (--remaining[p.island]! === 0) builtAt[p.island] = e.progress;
        if (p.band === 'restore' && --restoreLeft[p.island]! === 0) restoredAt[p.island] = e.progress;
        bought = true;
        break;
      }
    }
    // An island ends after the last earning at its last garden's progress (that garden's solve,
    // leaf, doubler and its chapter's bonuses all land at the same progress).
    const after = earnings[n + 1]?.progress ?? Infinity;
    for (let i = 0; i < islands; i++) {
      if (!ended[i] && e.progress >= ends[i]! + 1 && after > ends[i]! + 1) {
        ended[i] = true;
        heldAtEnd[i] = coins;
        idleAtEnd[i] = remaining[i]! > 0 ? coins : 0;
      }
    }
  }
  // "By the end of its own gardens" counts coins earned up to that garden's solve, in main-path
  // progress, not days: a fast player can finish one island and start the next on the same day.
  const done = (i: number) => run.islandDoneDay[i]! < Infinity;
  return {
    firstPurchase: first,
    builtByOwnEnd: builtAt.map((g, i) => done(i) && g <= ends[i]! + 1),
    builtByNextEnd: builtAt.map((g, i) => g < Infinity && (i + 1 < islands ? g <= ends[i + 1]! + 1 : true)),
    restoredByOwnEnd: restoredAt.map((g, i) => done(i) && g <= ends[i]! + 1),
    heldAtEnd,
    idleAtEnd,
  };
}

/** Simulated players for every profile, `perProfile` each, seeded. */
export function simulateBuilders(gardens: readonly BuildGarden[], perProfile: number, seed: number, extras = true, economy: Economy = PLAYER_CONFIG.economy): BuildRun[] {
  const runs: BuildRun[] = [];
  PLAYER_CONFIG.profiles.forEach((p, k) => {
    const rng = createRng(deriveSeed(seed, k * 2 + (extras ? 0 : 1)));
    const h = PLAYER_CONFIG.building.habits[p.id];
    if (!h) throw new Error(`no building habits for profile ${p.id}`);
    for (let n = 0; n < perProfile; n++) runs.push(playBuilder(gardens, p, h, rng, extras, economy));
  });
  return runs;
}

/** A share over runs, each profile weighted by its share of players (runs of unknown profiles ignored). */
export function weightedShare<T>(runs: readonly BuildRun[], values: readonly T[], test: (v: T, run: BuildRun) => boolean | null): number {
  let s = 0;
  for (const p of PLAYER_CONFIG.profiles) {
    let n = 0, yes = 0;
    runs.forEach((r, k) => {
      if (r.profile !== p.id) return;
      const t = test(values[k]!, r);
      if (t === null) return;
      n++;
      if (t) yes++;
    });
    s += p.share * (n ? yes / n : 0);
  }
  return s;
}
