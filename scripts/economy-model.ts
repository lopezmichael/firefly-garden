// The building economy planning model (docs/plans/2026-12-11-building-economy.md).
//
// A seeded, standalone model that plays simulated players day by day through the launch pack's
// main path (8 islands of 5 chapters of about 10 gardens), earning coins from every source the plan
// decided and spending them on each island's catalog. It compares ways of deciding what a full
// island should cost. It is a planning tool: once a method is chosen, the economy moves into
// PLAYER_CONFIG and the simulator (players.ts) as the plan says, and this script can go.
//
//   node scripts/economy-model.ts          prints the comparison and writes reports/build-economy.json
//
// Garden times come from each level's stored estimate (`seconds`), scaled by the profile's speed
// and stretched for gardens above the player's skill. Players who quit are not modelled: these
// numbers describe players who keep playing (the simulator's journey report covers churn).
import { readFileSync, writeFileSync } from 'node:fs';
import { PLAYER_CONFIG } from '../packages/core/src/index.ts';
import type { PlayerProfile } from '../packages/core/src/index.ts';
import { ROSE_BED, ROSE_BED_TOTAL } from '../apps/game/src/state/island/catalog.ts';

// ---------------------------------------------------------------------------------- the model
export const MODEL = {
  seed: 20261211,
  playersPerProfile: 2000,
  days: 400,
  /** Decided 2026-12-11: gardens pay by difficulty. */
  payByTier: { 1: 8, 2: 10, 3: 14, 4: 20 } as Readonly<Record<number, number>>,
  startingCoins: 60,
  chapterBonus: 30,
  /** Extra sources (decided in principle; amounts are first estimates). */
  leaf: 5,
  /** Decided 2026-12-11: finishing a whole chapter without a hint pays this once per chapter. */
  cleanChapter: 100,
  daily: 25,
  dailySeconds: 120,
  welcome: 10,
  replay: 3,
  replayCap: 10,
  replaySeconds: 70,
  /** The garden doubler is offered on every this-many-th garden (never twice in a row). */
  doublerEvery: 5,
  /** Seconds between gardens (celebration, tap to continue). */
  transitionSeconds: 8,
  /** Time multiplier per tier above the player's skill (a stretch, as in PLAYER_CONFIG). */
  stretchPerTier: 0.75,
  /** Chance of a no-hint first solve, by tier minus skill (≤0, 1, ≥2). ASSUMPTION. */
  leafChance: [0.9, 0.55, 0.25] as readonly number[],
  /**
   * How each profile plays, by profile id. ASSUMPTIONS until real data exists: minutes on a day they
   * play, days a week, the chance they do the daily garden on a play day, replays on a play day,
   * and how much more or less than the profile's ad willingness they take a doubler. Each player
   * draws their own habits around these (habitSpread), so some never touch the extras.
   */
  habits: {
    newcomer: { minutes: 12, daysPerWeek: 4, daily: 0.5, replays: 0.5, adTake: 1.0 },
    casual: { minutes: 18, daysPerWeek: 5, daily: 0.6, replays: 1.5, adTake: 1.0 },
    puzzler: { minutes: 25, daysPerWeek: 5, daily: 0.75, replays: 1.0, adTake: 1.0 },
    expert: { minutes: 35, daysPerWeek: 6, daily: 0.85, replays: 0.5, adTake: 1.0 },
  } as Readonly<Record<string, Habits>>,
  /** Each player's habits are the profile's times a factor drawn uniformly from this range. */
  habitSpread: [0.0, 2.0] as readonly [number, number],
  /** Catalog shape per island (shares of its full price). */
  catalog: {
    restore: { count: 5, share: 0.15 },
    grow: { count: 15, share: 0.55 },
    /** Wonders unlock in these chapters (1-based within the island), with these shares. */
    wonders: [
      { chapter: 2, share: 0.08 },
      { chapter: 4, share: 0.1 },
      { chapter: 5, share: 0.12 },
    ],
  },
};

interface Habits {
  readonly minutes: number;
  readonly daysPerWeek: number;
  readonly daily: number;
  readonly replays: number;
  readonly adTake: number;
}

// ---------------------------------------------------------------------------------- the pack
interface Garden {
  readonly island: number;
  readonly chapter: number; // 0..4 within the island
  readonly tier: number;
  readonly seconds: number;
}

const launch = JSON.parse(readFileSync('levels/launch.json', 'utf8')) as { levels: { id: string; tier: number; seconds: number }[] };
const manifest = JSON.parse(readFileSync('levels/manifest.json', 'utf8')) as { chapters: { id: string; area: string; levels: string[] }[] };
const byId = new Map(launch.levels.map((l) => [l.id, l]));
const areas: string[] = [];
for (const c of manifest.chapters) if (!areas.includes(c.area)) areas.push(c.area);
const gardens: Garden[] = [];
const chapterOfArea = new Map<string, number>();
for (const c of manifest.chapters) {
  const island = areas.indexOf(c.area);
  const k = chapterOfArea.get(c.area) ?? 0;
  chapterOfArea.set(c.area, k + 1);
  for (const id of c.levels) {
    const l = byId.get(id);
    if (!l) throw new Error(`manifest names ${id}, which launch.json lacks`);
    gardens.push({ island, chapter: k, tier: l.tier, seconds: l.seconds });
  }
}
const ISLANDS = areas.length;
/** Index of the last garden of each island. */
const islandEnd = areas.map((_, i) => gardens.reduce((last, g, k) => (g.island === i ? k : last), -1));

// ---------------------------------------------------------------------------------- rng
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------- a player's earnings
type Source = 'clean' | 'start' | 'solve' | 'chapter' | 'leaf' | 'daily' | 'welcome' | 'replay' | 'doubler' | 'chapterDoubler';

interface Earning {
  readonly day: number;
  /** Main-path gardens solved when this was earned. */
  readonly progress: number;
  readonly coins: number;
  readonly source: Source;
}

interface Run {
  readonly profile: string;
  readonly earnings: Earning[];
  /** Day each island's last garden was solved (Infinity if never within the horizon). */
  readonly islandDoneDay: number[];
  /** Seconds of play when each island's last garden was solved. */
  readonly islandDoneSeconds: number[];
  readonly totalSeconds: number;
}

function playOne(profile: PlayerProfile, habits: Habits, r: () => number, extras: boolean): Run {
  const [s0, s1] = MODEL.habitSpread;
  const draw = (): number => s0 + r() * (s1 - s0);
  const minutes = habits.minutes * (0.6 + r() * 0.8);
  const dailyRate = extras ? Math.min(1, habits.daily * draw()) : 0;
  const replaysPerDay = extras ? Math.round(habits.replays * draw()) : 0;
  const adTake = extras ? Math.min(1, profile.adWillingness * habits.adTake * draw()) : 0;
  const earnings: Earning[] = [{ day: 0, progress: 0, coins: MODEL.startingCoins, source: 'start' }];
  const islandDoneDay = Array<number>(ISLANDS).fill(Infinity);
  const islandDoneSeconds = Array<number>(ISLANDS).fill(Infinity);
  let next = 0;
  let total = 0;
  let lastDoubled = -10;
  // Whether every garden of the chapter so far was solved without a hint (the leaf was earned).
  let clean = true;
  for (let day = 1; day <= MODEL.days && next < gardens.length; day++) {
    if (r() > habits.daysPerWeek / 7) continue;
    let budget = minutes * 60 * (0.7 + r() * 0.6);
    const earn = (coins: number, source: Source): void => {
      earnings.push({ day, progress: next, coins, source });
    };
    if (extras) earn(MODEL.welcome, 'welcome');
    if (r() < dailyRate) {
      earn(MODEL.daily, 'daily');
      budget -= MODEL.dailySeconds * profile.speed;
    }
    const replayTime = Math.min(MODEL.replayCap, replaysPerDay) * MODEL.replaySeconds * profile.speed;
    budget -= replayTime;
    while (budget > 0 && next < gardens.length) {
      const g = gardens[next]!;
      const gap = g.tier - profile.skill;
      const t = (g.seconds * profile.speed * (gap > 0 ? 1 + gap * MODEL.stretchPerTier : 1)) * (0.7 + r() * 0.7) + MODEL.transitionSeconds;
      budget -= t;
      total += t;
      const pay = MODEL.payByTier[g.tier] ?? 10;
      next++;
      earn(pay, 'solve');
      const leaf = extras && r() < (MODEL.leafChance[Math.max(0, Math.min(2, gap))] ?? 0);
      if (leaf) earn(MODEL.leaf, 'leaf');
      else clean = false;
      // The doubler doubles the whole garden's coins, the leaf included (Michael, 2026-12-11).
      if (extras && next % MODEL.doublerEvery === 0 && next - lastDoubled > 1 && r() < adTake) {
        earn(pay + (leaf ? MODEL.leaf : 0), 'doubler');
        lastDoubled = next;
      }
      const after = gardens[next];
      if (!after || after.chapter !== g.chapter || after.island !== g.island) {
        earn(MODEL.chapterBonus, 'chapter');
        if (extras && clean) earn(MODEL.cleanChapter, 'clean');
        clean = true;
        if (extras && r() < adTake) earn(MODEL.chapterBonus, 'chapterDoubler');
      }
      if (!after || after.island !== g.island) {
        islandDoneDay[g.island] = day;
        islandDoneSeconds[g.island] = total;
      }
    }
    if (replayTime > 0 && next > 1) for (let k = 0; k < Math.min(MODEL.replayCap, replaysPerDay); k++) earn(MODEL.replay, 'replay');
    total += replayTime;
  }
  return { profile: profile.id, earnings, islandDoneDay, islandDoneSeconds, totalSeconds: total };
}

// ---------------------------------------------------------------------------------- catalogs and buying
interface Piece {
  readonly island: number;
  readonly unlockAt: number; // main-path progress (gardens solved) at which it unlocks
  readonly price: number;
  readonly band: 'restore' | 'grow' | 'wonder';
}

const round5 = (x: number): number => Math.max(5, Math.round(x / 5) * 5);
/** Main-path progress at which chapter `c` (0-based) of island `i` starts. */
function chapterStart(i: number, c: number): number {
  return gardens.findIndex((g) => g.island === i && g.chapter === c);
}

export function catalog(prices: readonly number[]): Piece[] {
  const out: Piece[] = [];
  const C = MODEL.catalog;
  prices.forEach((P, i) => {
    for (let c = 0; c < C.restore.count; c++) out.push({ island: i, unlockAt: chapterStart(i, c), price: round5((P * C.restore.share) / C.restore.count), band: 'restore' });
    const weights = Array.from({ length: C.grow.count }, (_, k) => 0.8 + (0.4 * k) / (C.grow.count - 1));
    const wsum = weights.reduce((a, b) => a + b, 0);
    weights.forEach((w, k) => {
      const c = Math.floor((k * 5) / C.grow.count);
      out.push({ island: i, unlockAt: chapterStart(i, c), price: round5((P * C.grow.share * w) / wsum), band: 'grow' });
    });
    for (const wd of C.wonders) out.push({ island: i, unlockAt: chapterStart(i, wd.chapter - 1), price: round5(P * wd.share), band: 'wonder' });
  });
  return out;
}

const BAND_ORDER = { restore: 0, grow: 1, wonder: 2 } as const;

interface BuyResult {
  /** Progress (gardens solved) when the player first bought anything. */
  readonly firstPurchase: number;
  /** Day each island's full catalog was bought (Infinity if not within the horizon). */
  readonly islandBuiltDay: number[];
  /** Whether each island's set was complete when its own last garden was solved, and when the next island's was. */
  readonly builtByOwnEnd: boolean[];
  readonly builtByNextEnd: boolean[];
  /** Coins held when each island's last garden was solved. */
  readonly heldAtEnd: number[];
  /** Coins held at that moment while some of that island's pieces were still unbought. */
  readonly idleAtEnd: number[];
}

function buy(run: Run, pieces: readonly Piece[]): BuyResult {
  // Players buy as soon as they can: the oldest island first, restore pieces, then the cheapest grow
  // piece, then wonders, so a wonder is the thing they save for.
  const left = [...pieces].sort((a, b) => a.island - b.island || BAND_ORDER[a.band] - BAND_ORDER[b.band] || a.price - b.price);
  const remaining = Array<number>(ISLANDS).fill(0);
  for (const p of pieces) remaining[p.island]!++;
  let coins = 0;
  let first = Infinity;
  const islandBuiltDay = Array<number>(ISLANDS).fill(Infinity);
  const builtAtProgress = Array<number>(ISLANDS).fill(Infinity);
  const heldAtEnd = Array<number>(ISLANDS).fill(0);
  const idleAtEnd = Array<number>(ISLANDS).fill(0);
  const ended = Array<boolean>(ISLANDS).fill(false);
  for (const e of run.earnings) {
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
        remaining[p.island]!--;
        if (remaining[p.island] === 0) {
          islandBuiltDay[p.island] = e.day;
          builtAtProgress[p.island] = e.progress;
        }
        bought = true;
        break;
      }
    }
    for (let i = 0; i < ISLANDS; i++) {
      if (!ended[i] && e.progress > islandEnd[i]!) {
        ended[i] = true;
        heldAtEnd[i] = coins;
        idleAtEnd[i] = remaining[i]! > 0 ? coins : 0;
      }
    }
  }
  // "By the end of its own gardens" includes the coins earned on the day that garden was solved.
  // Measured in main-path progress, not days: a fast player can finish one island and start the
  // next on the same day, and the next island's coins must not count toward the first.
  // (A player who never reached an island never built it "on time".)
  const builtByOwnEnd = builtAtProgress.map((g, i) => g < Infinity && run.islandDoneDay[i]! < Infinity && g <= islandEnd[i]! + 1);
  const builtByNextEnd = builtAtProgress.map((g, i) => g < Infinity && (i + 1 < ISLANDS ? g <= islandEnd[i + 1]! + 1 : true));
  return { firstPurchase: first, islandBuiltDay, builtByOwnEnd, builtByNextEnd, heldAtEnd, idleAtEnd };
}

// ---------------------------------------------------------------------------------- pricing methods
const profiles = PLAYER_CONFIG.profiles;
function runAll(extras: boolean): Run[] {
  const runs: Run[] = [];
  profiles.forEach((p, k) => {
    const r = rng(MODEL.seed + k * 7919 + (extras ? 0 : 104729));
    const h = MODEL.habits[p.id];
    if (!h) throw new Error(`no habits for profile ${p.id}`);
    for (let n = 0; n < MODEL.playersPerProfile; n++) runs.push(playOne(p, h, r, extras));
  });
  return runs;
}

const runs = runAll(true);
const plainRuns = runAll(false);
/** Weighted mean over runs, each profile weighted by its player share. */
function weighted(values: (run: Run, k: number) => number): number {
  // Every run counts, whether or not it reached the island in question.
  let s = 0;
  for (const p of profiles) {
    const idx = runs.map((r, k) => [r, k] as const).filter(([r]) => r.profile === p.id);
    s += (p.share * idx.reduce((a, [r, k]) => a + values(r, k), 0)) / idx.length;
  }
  return s;
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

/** Coins from the main path alone: start (first island), garden pay and chapter bonuses. */
const mainPathPay = areas.map((_, i) => {
  let s = i === 0 ? MODEL.startingCoins : 0;
  for (let k = 0; k < gardens.length; k++) {
    const g = gardens[k]!;
    if (g.island !== i) continue;
    s += MODEL.payByTier[g.tier] ?? 10;
    const after = gardens[k + 1];
    if (!after || after.chapter !== g.chapter || after.island !== g.island) s += MODEL.chapterBonus;
  }
  return s;
});

/** Coins a run earned between the end of the previous island and the end of island i. */
function islandEarnings(run: Run, i: number): number {
  const from = i === 0 ? -1 : run.islandDoneDay[i - 1]!;
  const to = run.islandDoneDay[i]!;
  if (to === Infinity) return NaN;
  return run.earnings.filter((e) => e.day > from && e.day <= to || (i === 0 && e.day === 0)).reduce((a, e) => a + e.coins, 0);
}

interface Method {
  readonly id: string;
  readonly name: string;
  readonly how: string;
  readonly prices: number[];
}

// A. A multiple of what the island's own gardens pay.
const MULTIPLE = 1.35;
const methodA: Method = {
  id: 'A',
  name: 'A multiple of the main path',
  how: `Each island costs ${MULTIPLE} times what its gardens and chapter bonuses pay.`,
  prices: mainPathPay.map((x) => round5(x * MULTIPLE)),
};

// B. The reference player: the median casual player who does some extras finishes exactly at the
// end of the island's gardens, so about half of casual players finish on time.
const casualRuns = runs.filter((r) => r.profile === 'casual');
const methodB: Method = {
  id: 'B',
  name: 'A reference player',
  how: 'Each island costs what the median casual player (extras at their own habits) earns while playing that island.',
  prices: areas.map((_, i) => round5(median(casualRuns.map((r) => islandEarnings(r, i)).filter((x) => !Number.isNaN(x))))),
};

// C. A time budget: an island costs its own play time plus a set share more, at the player base's
// median earning rate (coins per minute of play, extras included).
const EXTRA_TIME = 0.4;
const rateOf = (r: Run): number => r.earnings.reduce((a, e) => a + e.coins, 0) / Math.max(1, r.totalSeconds / 60);
const coinsPerMinute = median(runs.map(rateOf));
const islandMinutes = areas.map((_, i) => median(casualRuns.map((r) => (r.islandDoneSeconds[i]! - (i ? r.islandDoneSeconds[i - 1]! : 0)) / 60).filter(Number.isFinite)));
const methodC: Method = {
  id: 'C',
  name: 'A time budget',
  how: `Each island costs the coins earned in its own play time plus ${Math.round(EXTRA_TIME * 100)}% more, at the median rate across all players (${coinsPerMinute.toFixed(1)} coins a minute, extras included).`,
  prices: islandMinutes.map((m) => round5(m * (1 + EXTRA_TIME) * coinsPerMinute)),
};

// ---------------------------------------------------------------------------------- evaluate
interface IslandRow {
  readonly island: string;
  readonly price: number;
  readonly mainPathCovers: number; // share of the price the main path alone pays
  readonly byOwnEnd: number; // all players, weighted
  readonly byOwnEndByProfile: Record<string, number>;
  readonly byNextEnd: number;
  readonly noExtrasByOwnEnd: number; // players who skip every extra
  readonly medianIdle: number;
}

function evaluate(m: Method): { method: Method; firstBy3: number; islands: IslandRow[] } {
  const pieces = catalog(m.prices);
  const results = runs.map((r) => buy(r, pieces));
  const plain = plainRuns.map((r) => buy(r, pieces));
  const firstBy3 = weighted((_, k) => (results[k]!.firstPurchase <= 3 ? 1 : 0));
  const islands = areas.map((name, i) => {
    const byProfile: Record<string, number> = {};
    for (const p of profiles) {
      const ks = runs.map((r, k) => [r, k] as const).filter(([r]) => r.profile === p.id && r.islandDoneDay[i]! < Infinity);
      byProfile[p.id] = ks.filter(([, k]) => results[k]!.builtByOwnEnd[i]).length / Math.max(1, ks.length);
    }
    const byOwnEnd = profiles.reduce((a, p) => a + p.share * (byProfile[p.id] ?? 0), 0);
    // Among players who reached the end of the next island (or of this one, for the last island).
    const j = Math.min(i + 1, ISLANDS - 1);
    let byNextEnd = 0;
    for (const p of profiles) {
      const ks = runs.map((r, k) => [r, k] as const).filter(([r]) => r.profile === p.id && r.islandDoneDay[j]! < Infinity);
      byNextEnd += (p.share * ks.filter(([, k]) => results[k]!.builtByNextEnd[i]).length) / Math.max(1, ks.length);
    }
    const noExtrasByOwnEnd = plain.filter((x) => x.builtByOwnEnd[i]).length / plain.length;
    const idle = median(results.map((x) => x.idleAtEnd[i]!));
    return { island: name, price: m.prices[i]!, mainPathCovers: mainPathPay[i]! / m.prices[i]!, byOwnEnd, byOwnEndByProfile: byProfile, byNextEnd, noExtrasByOwnEnd, medianIdle: idle };
  });
  return { method: m, firstBy3, islands };
}

// D. Work back from the outcome: each island's price is set so that a target share of players
// (weighted by profile) has built it by the end of its own gardens. Searched island by island,
// since buying an earlier island delays the next one. Searched on a subset for speed.
const TARGET_ON_TIME = 0.5;
const sample = runs.filter((_, k) => k % 4 === 0);
const sampleProfiles = sample.map((r) => r.profile);
function onTimeShare(prices: number[], i: number): number {
  const pieces = catalog(prices);
  const res = sample.map((r) => buy(r, pieces));
  let s = 0;
  for (const p of profiles) {
    const ks = res.map((x, k) => [x, k] as const).filter(([, k]) => sampleProfiles[k] === p.id && sample[k]!.islandDoneDay[i]! < Infinity);
    s += (p.share * ks.filter(([x]) => x.builtByOwnEnd[i]).length) / Math.max(1, ks.length);
  }
  return s;
}
const pricesD = mainPathPay.map((x) => round5(x * 1.5));
for (let i = 0; i < ISLANDS; i++) {
  let lo = mainPathPay[i]! * 0.8;
  let hi = mainPathPay[i]! * 3;
  for (let it = 0; it < 9; it++) {
    const mid = (lo + hi) / 2;
    pricesD[i] = round5(mid);
    if (onTimeShare(pricesD, i) > TARGET_ON_TIME) lo = mid;
    else hi = mid;
  }
  pricesD[i] = round5((lo + hi) / 2);
}
const methodD: Method = {
  id: 'D',
  name: 'Work back from the outcome',
  how: `Each island's price is searched so that ${Math.round(TARGET_ON_TIME * 100)}% of players (weighted by profile) have built it by the end of its own gardens.`,
  prices: pricesD,
};

// A's dial: how the on-time share moves with the multiple.
const sweep = [1.35, 1.5, 1.65, 1.8, 2.0].map((k) => {
  const prices = mainPathPay.map((x) => round5(x * k));
  return { multiple: k, roseOnTime: onTimeShare(prices, 0), orchardOnTime: onTimeShare(prices, 1) };
});

const evaluated = [methodA, methodB, methodC, methodD].map(evaluate);

// The Rose Bed's real catalog (apps/game/src/state/island/catalog.ts), checked against method D: the other islands keep
// D's generic catalogs, the Rose Bed's pieces are the priced spots with their chapter unlocks.
function withRoseCatalog(prices: readonly number[]): Piece[] {
  const rose: Piece[] = ROSE_BED.map((sp) => ({ island: 0, unlockAt: chapterStart(0, sp.chapter - 1), price: sp.price, band: sp.band }));
  return [...rose, ...catalog(prices).filter((p) => p.island !== 0)];
}
const rosePieces = withRoseCatalog(pricesD);
const roseResults = runs.map((r) => buy(r, rosePieces));
const roseOnTime: Record<string, number> = {};
for (const p of profiles) {
  const ks = runs.map((r, k) => [r, k] as const).filter(([r]) => r.profile === p.id && r.islandDoneDay[0]! < Infinity);
  roseOnTime[p.id] = ks.filter(([, k]) => roseResults[k]!.builtByOwnEnd[0]).length / Math.max(1, ks.length);
}
const roseAll = profiles.reduce((a, p) => a + p.share * (roseOnTime[p.id] ?? 0), 0);
const roseFirstBy3 = weighted((_, k) => (roseResults[k]!.firstPurchase <= 3 ? 1 : 0));
// What a casual player can afford chapter by chapter: coins earned by each chapter's end against
// the price of everything unlocked so far. "By the chapter's end" means up to the day its last
// garden was solved, the same cutoff for every chapter.
const roseChapters = [1, 2, 3, 4, 5].map((c) => {
  const end = c < 5 ? chapterStart(0, c) : islandEnd[0]! + 1;
  const earned = median(casualRuns.flatMap((r) => {
    const done = r.earnings.find((e) => e.source === 'solve' && e.progress === end);
    return done ? [r.earnings.filter((e) => e.progress <= end && e.day <= done.day).reduce((a, e) => a + e.coins, 0)] : [];
  }));
  const unlocked = ROSE_BED.filter((sp) => sp.chapter <= c).reduce((a, sp) => a + sp.price, 0);
  return { chapter: c, casualEarned: earned, unlockedPrice: unlocked };
});

// Where the coins come from, for the casual player, over the Rose Bed.
const sources: Record<string, number> = {};
for (const r of casualRuns) {
  const end = r.islandDoneDay[0]!;
  for (const e of r.earnings) if (e.day <= end) sources[e.source] = (sources[e.source] ?? 0) + e.coins / casualRuns.length;
}
const pct = (x: number): string => `${Math.round(x * 100)}%`;
const daysTo = (i: number, id: string): number => median(runs.filter((r) => r.profile === id).map((r) => r.islandDoneDay[i]!).filter(Number.isFinite));

const lines: string[] = [];
lines.push(`Main path pay per island: ${areas.map((a, i) => `${a} ${mainPathPay[i]}`).join(', ')}`);
lines.push(`Casual player, Rose Bed coins by source: ${Object.entries(sources).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
lines.push(`Median days to finish the Rose Bed's gardens: ${profiles.map((p) => `${p.id} ${daysTo(0, p.id)}`).join(', ')}`);
lines.push(`Median minutes of play per island (casual): ${islandMinutes.map((m) => Math.round(m)).join(', ')}`);
for (const ev of evaluated) {
  lines.push('');
  lines.push(`${ev.method.id}. ${ev.method.name}: ${ev.method.how}`);
  lines.push(`   First purchase within 3 gardens: ${pct(ev.firstBy3)}`);
  lines.push('   | Island | Price | Main path pays | Built by its own end (all / newcomer / casual / puzzler / expert) | No extras, by own end | By the next end | Median idle coins |');
  for (const row of ev.islands) {
    const b = row.byOwnEndByProfile;
    lines.push(`   | ${row.island} | ${row.price} | ${pct(row.mainPathCovers)} | ${pct(row.byOwnEnd)} (${pct(b['newcomer'] ?? 0)} / ${pct(b['casual'] ?? 0)} / ${pct(b['puzzler'] ?? 0)} / ${pct(b['expert'] ?? 0)}) | ${pct(row.noExtrasByOwnEnd)} | ${pct(row.byNextEnd)} | ${Math.round(row.medianIdle)} |`);
  }
}
lines.push('');
lines.push(`Rose Bed catalog (apps/game/src/state/island/catalog.ts): ${ROSE_BED.length} spots, ${ROSE_BED_TOTAL} coins (D's price ${pricesD[0]}).`);
lines.push(`   On time: ${pct(roseAll)} (${profiles.map((p) => `${p.id} ${pct(roseOnTime[p.id] ?? 0)}`).join(', ')}); first purchase within 3 gardens ${pct(roseFirstBy3)}`);
lines.push(`   Casual player by chapter end, coins earned / price of everything unlocked: ${roseChapters.map((x) => `ch${x.chapter} ${Math.round(x.casualEarned)}/${x.unlockedPrice}`).join(', ')}`);
lines.push('');
lines.push(`A's dial (share built on time, Rose Bed / Orchard): ${sweep.map((x) => `${x.multiple}× ${pct(x.roseOnTime)} / ${pct(x.orchardOnTime)}`).join(', ')}`);
console.log(lines.join('\n'));
writeFileSync(
  'reports/build-economy.json',
  JSON.stringify({ model: MODEL, mainPathPay, coinsPerMinute, islandMinutes, sources, methods: evaluated, sweep, roseCatalog: { total: ROSE_BED_TOTAL, onTime: roseOnTime, onTimeAll: roseAll, firstBy3: roseFirstBy3, chapters: roseChapters } }, (_, v) => (v === Infinity ? null : v), 1) + '\n',
);
