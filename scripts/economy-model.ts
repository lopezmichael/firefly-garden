// The building economy planning model (docs/plans/2026-12-11-building-economy.md).
//
// A seeded model that plays simulated players day by day through the launch pack's
// main path (8 islands of 5 chapters of about 10 gardens), earning coins from every source the plan
// decided and spending them on each island's catalog. It compares ways of deciding what a full
// island should cost, and checks the Rose Bed's priced catalog against method D. The simulation and
// its amounts live in packages/core (building.ts, PLAYER_CONFIG); this script prices new islands
// (docs/design/world-economy.md) and writes the comparison.
//
//   node scripts/economy-model.ts          prints the comparison and writes reports/build-economy.json
//
// Garden times come from each level's stored estimate (`seconds`), scaled by the profile's speed
// and stretched for gardens above the player's skill. Players who quit are not modelled: these
// numbers describe players who keep playing (the simulator's journey report covers churn).
import { readFileSync, writeFileSync } from 'node:fs';
import { buyPieces, chapterStart, mainPathPay as mainPathPayOf, PLAYER_CONFIG, simulateBuilders, weightedShare } from '../packages/core/src/index.ts';
import type { BuildGarden, BuildRun as Run, Piece } from '../packages/core/src/index.ts';
import type { BuyResult } from '../packages/core/src/index.ts';
import { HOMES } from '../apps/game/src/state/island/homes.ts';

// ---------------------------------------------------------------------------------- the model
// The amounts are the shipped economy (PLAYER_CONFIG.economy) and the habits PLAYER_CONFIG.building;
// the simulation itself is packages/core/src/building.ts, the same one tests/economy.test.ts checks.
export const MODEL = {
  seed: 20261211,
  playersPerProfile: 2000,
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

// ---------------------------------------------------------------------------------- the pack
type Garden = BuildGarden;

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

// ---------------------------------------------------------------------------------- catalogs and buying
const round5 = (x: number): number => Math.max(5, Math.round(x / 5) * 5);
const chapterStartAt = (i: number, c: number): number => chapterStart(gardens, i, c);

export function catalog(prices: readonly number[]): Piece[] {
  const out: Piece[] = [];
  const C = MODEL.catalog;
  prices.forEach((P, i) => {
    for (let c = 0; c < C.restore.count; c++) out.push({ island: i, unlockAt: chapterStartAt(i, c), price: round5((P * C.restore.share) / C.restore.count), band: 'restore' });
    const weights = Array.from({ length: C.grow.count }, (_, k) => 0.8 + (0.4 * k) / (C.grow.count - 1));
    const wsum = weights.reduce((a, b) => a + b, 0);
    weights.forEach((w, k) => {
      const c = Math.floor((k * 5) / C.grow.count);
      out.push({ island: i, unlockAt: chapterStartAt(i, c), price: round5((P * C.grow.share * w) / wsum), band: 'grow' });
    });
    for (const wd of C.wonders) out.push({ island: i, unlockAt: chapterStartAt(i, wd.chapter - 1), price: round5(P * wd.share), band: 'wonder' });
  });
  return out;
}

// ---------------------------------------------------------------------------------- pricing methods
const profiles = PLAYER_CONFIG.profiles;
const runAll = (extras: boolean): Run[] => simulateBuilders(gardens, MODEL.playersPerProfile, MODEL.seed, extras);
const buy = (run: Run, pieces: readonly Piece[]) => buyPieces(gardens, run, pieces);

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
const mainPathPay = mainPathPayOf(gardens);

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

// The real catalogs (apps/game/src/state/island/catalog.ts), checked against method D: the Rose Bed's
// and the Orchard's pieces are their priced spots with their chapter unlocks, later islands keep D's
// generic catalogs. Coins left over from one island carry into the next (Orchard plan, C3).
// Each plantable island's catalog, at its area's place on the main path.
const REAL = HOMES.map((h) => ({ area: h.island.area, i: areas.indexOf(h.island.area), spots: h.catalog })).filter((h) => h.i >= 0);
const realPieces: Piece[] = [
  ...REAL.flatMap(({ i, spots }) => spots.map((sp) => ({ island: i, unlockAt: chapterStartAt(i, sp.chapter - 1), price: sp.price, band: sp.band }))),
  ...catalog(pricesD).filter((p) => !REAL.some((h) => h.i === p.island)),
];
const realResults = runs.map((r) => buy(r, realPieces));
const realFirstBy3 = weighted((_, k) => (realResults[k]!.firstPurchase <= 3 ? 1 : 0));
type Test = (b: BuyResult, r: Run) => boolean | null;
/** A test's share among one profile's players (those it doesn't skip). */
function profileShare(id: string, test: Test): number {
  const t = runs.flatMap((r, k) => (r.profile === id ? [test(realResults[k]!, r)] : [])).filter((x) => x !== null);
  return t.filter(Boolean).length / Math.max(1, t.length);
}
function realCatalog({ area, i, spots }: (typeof REAL)[number]) {
  const builtOnTime: Test = (b, r) => (r.islandDoneDay[i]! < Infinity ? b.builtByOwnEnd[i]! : null);
  const onTime = Object.fromEntries(profiles.map((p) => [p.id, profileShare(p.id, builtOnTime)]));
  const onTimeAll = weightedShare(runs, realResults, builtOnTime);
  // What a casual player can afford chapter by chapter: coins earned on this island by each
  // chapter's end, and those carried in from the islands before, against the price of everything
  // unlocked so far. "By the chapter's end" means up to the day its last garden was solved.
  const start = chapterStartAt(i, 0);
  const chapters = [1, 2, 3, 4, 5].map((c) => {
    const end = c < 5 ? chapterStartAt(i, c) : islandEnd[i]! + 1;
    const earned = median(casualRuns.flatMap((r) => {
      const done = r.earnings.find((e) => e.source === 'solve' && e.progress === end);
      return done ? [r.earnings.filter((e) => e.progress > start && e.progress <= end && e.day <= done.day).reduce((a, e) => a + e.coins, 0)] : [];
    }));
    const unlocked = spots.filter((sp) => sp.chapter <= c).reduce((a, sp) => a + sp.price, 0);
    return { chapter: c, casualEarned: earned, unlockedPrice: unlocked };
  });
  // Coins still held as the island's gardens begin (left from the islands before), for the casual player.
  const carried = i === 0 ? 0 : median(runs.flatMap((r, k) => (r.profile === 'casual' ? [realResults[k]!.heldAtEnd[i - 1]!] : [])));
  // Built by the end of the next island's gardens, among players who finished them.
  const byNextEnd = i + 1 < ISLANDS ? weightedShare(runs, realResults, (b, r) => (r.islandDoneDay[i + 1]! < Infinity ? b.builtByNextEnd[i]! : null)) : null;
  return { area, island: i, total: spots.reduce((a, sp) => a + sp.price, 0), spots: spots.length, onTime, onTimeAll, chapters, carried, byNextEnd };
}
const realCats = REAL.map(realCatalog);
const catalogOf = (area: string) => realCats.find((c) => c.area === area);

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
for (const c of realCats) {
  lines.push(`${c.area} catalog (apps/game/src/state/island/catalog.ts): ${c.spots} spots, ${c.total} coins (D's price ${pricesD[c.island]}).`);
  lines.push(`   On time: ${pct(c.onTimeAll)} (${profiles.map((p) => `${p.id} ${pct(c.onTime[p.id] ?? 0)}`).join(', ')}); built by the next island's end: ${c.byNextEnd === null ? 'n/a' : pct(c.byNextEnd)}`);
  lines.push(`   Casual player: carried in ${Math.round(c.carried)}; by chapter end, coins earned here / price of everything unlocked: ${c.chapters.map((x) => `ch${x.chapter} ${Math.round(x.casualEarned)}/${x.unlockedPrice}`).join(', ')}`);
}
lines.push(`First purchase within 3 gardens: ${pct(realFirstBy3)}`);
lines.push('');
lines.push(`A's dial (share built on time, Rose Bed / Orchard): ${sweep.map((x) => `${x.multiple}× ${pct(x.roseOnTime)} / ${pct(x.orchardOnTime)}`).join(', ')}`);
console.log(lines.join('\n'));
writeFileSync(
  'reports/build-economy.json',
  JSON.stringify({ model: { ...MODEL, economy: PLAYER_CONFIG.economy, building: PLAYER_CONFIG.building }, mainPathPay, coinsPerMinute, islandMinutes, sources, methods: evaluated, sweep, roseCatalog: { ...catalogOf('Rose Bed'), firstBy3: realFirstBy3 }, orchardCatalog: catalogOf('Orchard') }, (_, v) => (v === Infinity ? null : v), 1) + '\n',
);
