/**
 * Hint-economy check: simulated players through the committed chapters with
 * the shipped economy. These are guardrails that hold today; the plan's
 * peak/breather hint-rate targets are tracked in the difficulty report until
 * the model is calibrated against real players.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildBoard, buyPieces, cellIndex, chapterStart, combine, gradeLevel, hint, hintCap, mainPathPay, measure, parseLevel, PLAYER_CONFIG, rampRoles, simHintGroup,
  simSteps, simulate, simulateBuilders, weightedShare, type BuildGarden, type Piece, type SimLevel,
} from '../packages/core/src/index.ts';
import { PLAYED_CHAPTERS } from '../apps/game/src/build.ts';
import { HOMES } from '../apps/game/src/state/island/homes.ts';

const DIR = join(import.meta.dirname, '..', 'levels');
const pack = JSON.parse(readFileSync(join(DIR, 'launch.json'), 'utf8')) as { levels: unknown[] };
const byId = new Map(pack.levels.map((l) => parseLevel(l)).map((l) => [l.id, l]));
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as { chapters: { id: string; area: string; levels: string[] }[] };

// The economy guardrails cover the main path this build plays, in order.
const played = PLAYED_CHAPTERS.map((id) => manifest.chapters.find((c) => c.id === id)!);
const simLevels: SimLevel[] = played.flatMap((c) => {
  const graded = c.levels.map((id) => {
    const level = byId.get(id)!;
    const board = buildBoard(level);
    const g = gradeLevel(level, board); // the count is shown, so players' traces use it
    return { id, g, board, score: measure(level, board, g).score };
  });
  const roles = rampRoles(graded);
  return graded.map(({ id, g, board }, i) => ({
    id, chapter: c.id, role: roles[i]!, steps: simSteps(g, board), fireflies: g.fireflies.length,
    tier: byId.get(id)!.tier!, hintCap: hintCap(board),
  }));
});
const results = PLAYER_CONFIG.profiles.map((p, k) => simulate(simLevels, p, PLAYER_CONFIG.economy, PLAYER_CONFIG.runs, 4242 + k));
const population = combine(results, PLAYER_CONFIG.profiles);

describe('hint economy (simulated, shipped economy)', () => {
  it('almost never leaves a stuck player without a way to get a hint (ads stay optional)', () => {
    let asked = 0, refused = 0;
    results.forEach((r, k) => {
      const w = PLAYER_CONFIG.profiles[k]!.share;
      for (const o of r.levels) {
        asked += (w * (o.freeHints + o.adHints + o.bankedHints + o.refusedHints)) / r.runs;
        refused += (w * o.refusedHints) / r.runs;
      }
    });
    expect(refused / asked).toBeLessThanOrEqual(0.05);
  });

  it('keeps at least 95% of players through chapter 1', () => {
    const lastOfChapter1 = simLevels.map((l) => l.chapter).lastIndexOf('c1');
    const cleared = results.reduce((a, r, k) => a + (PLAYER_CONFIG.profiles[k]!.share * r.levels[lastOfChapter1]!.solved) / r.runs, 0);
    expect(cleared).toBeGreaterThanOrEqual(0.95);
  });

  it('keeps breathers under 5% hint use on average (project plan target)', () => {
    const breathers = population.filter((_, i) => simLevels[i]!.role === 'breather');
    const mean = breathers.reduce((a, l) => a + l.hintRate, 0) / breathers.length;
    expect(breathers.length).toBeGreaterThan(0);
    expect(mean).toBeLessThan(0.05);
  });

  it('has no level where more than 40% of plays need a hint', () => {
    const worst = population.reduce((m, l) => Math.max(m, l.hintRate), 0);
    expect(worst).toBeLessThanOrEqual(0.4);
  });

  it('adds each hint-only tile once, and never one the walk has already decided', () => {
    for (const l of simLevels) {
      const before = new Set<number>();
      for (const s of l.steps) {
        if (s.hintOnly) expect(before.has(s.cell!), `${l.id} tile ${s.cell}`).toBe(false);
        before.add(s.cell!);
      }
    }
  });

  it('models hints the way the game gives them: the simulated hint matches the real one from the same position', () => {
    // From every step of every played level, with the fireflies placed so far and no X
    // marks: does the real hint cross tiles or point, and does the simulated one (`simHintGroup`)
    // cross the same tiles? Crossing versus pointing is what drives the economy and matches
    // closely; the exact tiles differ more, since the real grader orders deductions from the
    // real position (2026-11-28, the Rose Bed: 626 and 313 of 653). Tiles the real hint crosses
    // before a firefly that the trace never decides are hint-only steps (2026-12-11, chapters 1
    // to 10: 1,430 and 866 of 1,444; 1,365 of 1,444 before them).
    let n = 0, kind = 0, exact = 0;
    for (const c of played) {
      for (const id of c.levels) {
        const level = byId.get(id)!;
        const board = buildBoard(level);
        const g = gradeLevel(level, board);
        const steps = simSteps(g, board);
        const answer = level.solution!.map((x) => cellIndex(board, x));
        steps.forEach((st, k) => {
          // A tile only a hint finds is never a step the player is stuck on.
          if (st.hintOnly) return;
          const on = steps.slice(0, k).filter((s) => s.value === 'firefly').map((s) => s.cell!);
          const h = hint(board, answer, on, new Set(), [], { maxTier: level.tier! });
          const real = h.kind === 'cross' ? [...h.cells].sort((a, b) => a - b).join() : '';
          const sim = simHintGroup(steps, k, new Set(), hintCap(board), level.tier!).map((j) => steps[j]!.cell!).sort((a, b) => a - b).join();
          n++;
          if ((real === '') === (sim === '')) kind++;
          if (real === sim) exact++;
        });
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(kind / n).toBeGreaterThanOrEqual(0.95);
    expect(exact / n).toBeGreaterThanOrEqual(0.45);
  });
});

// The building economy (docs/plans/2026-12-11-building-economy.md, "Targets the simulation should
// check"): simulated players earn through the main path this build plays and spend on each island's
// priced catalog, the Rose Bed's and then the Orchard's, carrying what they hold from one to the next.
describe('building economy (simulated, shipped amounts and the island catalogs)', () => {
  const rawLevels = pack.levels as { id: string; tier: number; seconds: number }[];
  const meta = new Map(rawLevels.map((l) => [l.id, l]));
  // Each garden on its area's island (in play order), its chapter counted within that island.
  const areas = [...new Set(played.map((c) => c.area))];
  const gardens: BuildGarden[] = played.flatMap((c) => {
    const island = areas.indexOf(c.area);
    const chapter = played.filter((d) => d.area === c.area).indexOf(c);
    return c.levels.map((id) => ({ island, chapter, tier: meta.get(id)!.tier, seconds: meta.get(id)!.seconds }));
  });
  // Each plantable island whose gardens this build plays (one not played yet has no main path to check).
  const islands = HOMES.map((h) => ({ area: h.island.area, i: areas.indexOf(h.island.area), spots: h.catalog })).filter((h) => h.i >= 0);
  const pieces: Piece[] = islands.flatMap(({ i, spots }) => spots.map((sp) => ({ island: i, unlockAt: chapterStart(gardens, i, sp.chapter - 1), price: sp.price, band: sp.band })));
  const runs = simulateBuilders(gardens, 600, 77);
  const bought = runs.map((r) => buyPieces(gardens, r, pieces));
  const plainRuns = simulateBuilders(gardens, 300, 78, false);
  const plain = plainRuns.map((r) => buyPieces(gardens, r, pieces));
  const finished = (r: { islandDoneDay: readonly number[] }, i: number) => r.islandDoneDay[i]! < Infinity;

  it('plays both islands, in order', () => {
    expect(islands.map((x) => x.area)).toEqual(['Rose Bed', 'Orchard']);
  });

  it('lets at least 90% of players buy a first piece by their third garden', () => {
    expect(weightedShare(runs, bought, (b) => b.firstPurchase <= 3)).toBeGreaterThanOrEqual(0.9);
  });

  for (const { area, i, spots } of islands) {
    describe(area, () => {
      it('is never finished on the main path alone, but about half of players finish it by its own end', () => {
        // Not vacuous: plain players do reach the island's end, they just can't afford it all by then.
        expect(plain.filter((_, k) => finished(plainRuns[k]!, i)).length).toBeGreaterThan(0);
        expect(plain.filter((b) => b.builtByOwnEnd[i]).length).toBe(0);
        const onTime = weightedShare(runs, bought, (b, r) => (finished(r, i) ? b.builtByOwnEnd[i]! : null));
        expect(onTime).toBeGreaterThanOrEqual(0.4);
        expect(onTime).toBeLessThanOrEqual(0.65);
      });

      it('keeps the basics in reach: at least 90% have every restore piece by the island\'s end', () => {
        expect(weightedShare(runs, bought, (b, r) => (finished(r, i) ? b.restoredByOwnEnd[i]! : null))).toBeGreaterThanOrEqual(0.9);
      });

      it('never lets coins pile up: a typical player holds under a quarter of the island\'s pay at its end while pieces are left', () => {
        // Only players with pieces still to buy: one who bought everything holds no idle coins by definition.
        const idle = bought.filter((b, k) => finished(runs[k]!, i) && !b.builtByOwnEnd[i]).map((b) => b.idleAtEnd[i]!).sort((a, b) => a - b);
        const median = idle[Math.floor(idle.length / 2)]!;
        expect(median).toBeLessThan(mainPathPay(gardens)[i]! / 4);
      });

      it('prices the catalog above what the main path pays, so finishing needs the extras', () => {
        expect(spots.reduce((a, sp) => a + sp.price, 0)).toBeGreaterThan(mainPathPay(gardens)[i]!);
      });
    });
  }

  it('lets at least 80% finish the Rose Bed by the end of the Orchard\'s gardens (the plan\'s third target)', () => {
    expect(weightedShare(runs, bought, (b, r) => (finished(r, 1) ? b.builtByNextEnd[0]! : null))).toBeGreaterThanOrEqual(0.8);
  });
});
