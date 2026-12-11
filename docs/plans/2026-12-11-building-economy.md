# Coins that build the islands: the economy proposal

**Status:** decided in principle (2026-12-11, see below). Nothing is built. The numbers are first
estimates, to be set by the simulated players before anything ships.

**What Michael asked for (2026-12-11):** work out how finishing gardens earns coins, and how coins
build the garden islands (`docs/design/garden-worlds.md`). It should be **hard**, so people keep
playing to earn more, but **balanced**.

## Decisions (Michael, 2026-12-11)

1. **Gardens pay by difficulty:** Easy 8, Medium 10, Hard 14, Expert 20, in place of a flat 10.
2. **Coins never gate the next island.** Every garden has exactly one solution, so solving is what
   moves a player on. The next island opens when its gardens are reached, whatever has been built.
   Building is the reward layer (option A below).
3. **Coins are never sold.** Ads pay for the game, so coins are earned only by playing and through
   optional rewarded ads.
4. **Extra coin sources are in:** the no-hint leaf, the daily garden, replays and the welcome-back
   gift.
5. **An optional video can double a garden's coins**, offered now and then on the complete card,
   beside the chapter bonus doubler that exists today.
6. **Fixed spots, with a choice on each.** Each island has fixed spots, and each spot offers a few
   pieces that fit it. The player builds the island by choosing what goes where.
7. **A little hard, not too hard.** The main path alone builds most of an island. Finishing it needs
   some of the extra coins (dailies, leaves, replays, doublers).

This replaces section 3 of `2026-11-28-hints-coins-journal.md` ("Coins plant the garden map"),
which planned planting spots on the old map. The idea is the same: coins grow the world you see.
What changes is that the world is now the island home.

## Where we are today

- **Earning:**
  - 60 coins to start.
  - 10 per garden solved.
  - 30 for finishing a chapter's main path, which a rewarded ad can double.
  - In the code: `PLAYER_CONFIG.economy` and `apps/game/src/state/wallet.ts`.
- **Spending:** nothing. Coins never buy hints (decided 2026-11-28): each garden gives three free
  hints, then an optional video gives three more.
- **The problem:** coins pile up and feel useless (Michael, 2026-11-28). In the shipped economy
  (`reports/dash/economy.json`), a simulated casual player ends the Rose Bed with **710 coins** and
  nothing to spend them on.
- **Time:** the simulation puts the Rose Bed's 50 gardens at about 80 to 90 minutes for a typical
  player, and each later area at 100 to 135 minutes (`reports/dash/chapters.json`).

## Ground rules (kept from earlier plans)

- **Hints never cost coins.** So the economy can be tight without blocking anyone stuck on a
  puzzle, and the hint ratchets stay exactly as they are:
  - at most 5% of hint requests refused;
  - at least 95% of players clear chapter 1.
- **Cozy, not compulsive.**
  - No energy, no lives, no timers to wait out, no loot boxes.
  - Nothing that punishes a missed day.
  - Portal players include children, so nothing manipulative.
- **Every rewarded ad is optional** and has a coin path that doesn't need it.
- **The economy lives in `PLAYER_CONFIG`.** Every source and sink is simulated, and the reports
  show it.
- **Everything bought is saved** and validated on load (known island, known spot, known piece).

## The loop

1. Solve gardens: earn coins.
2. Spend coins on the current island: a bed, a lamp, a waterfall, more land. The island visibly
   comes alive.
3. Finish chapters: new pieces unlock, and a friend moves in behind a burrow door (a reward, never
   bought).
4. Finish the island's gardens: the bridge lights and the next island opens. The last island isn't
   fully built yet, which is a reason to keep playing, and to come back to finish it.

## Earning: proposed sources

| Source | Proposal | Why |
| --- | --- | --- |
| **Solve a garden** | **Decided:** paid by difficulty: Easy 8, Medium 10, Hard 14, Expert 20 (today a flat 10) | Hard gardens feel worth it, and later areas pay more without new rules because they have more hard gardens |
| **Chapter bonus** | 30, doubled by an optional ad (as today) | Kept |
| **Garden doubler** | **Decided:** an optional video on the complete card doubles that garden's coins. Offered now and then (about one garden in five, never twice in a row), never in the same break as a midgame ad (the project plan's ad rule), with "No thanks" the same size | Ads pay for the game, so a fair, optional boost is the right way to earn faster |
| **No-hint leaf** | **Decided:** +5 the first time a garden is solved without a hint (the "mastery mark" in the rewards plan) | Rewards skill without punishing hints |
| **Daily garden** | **Decided:** 25 a day, plus a little more on a streak (the gentle streak in the rewards plan) | The return loop: a reason to open the game tomorrow when the island is nearly done |
| **Replay a finished garden** | **Decided:** 3 coins, at most 10 replays a day | A slow, honest way to save up. Capped so it never feels like the best use of time |
| **Welcome-back gift** | **Decided:** a few coins on the first visit of a day, capped | Lifts return, costs little |

"Decided" means the source is in. Its amount and caps are first estimates until the simulation sets
them (only the solve pay by difficulty is fixed).

What the Rose Bed pays on its 50 main-path gardens, from the stored tiers in `levels/launch.json`:

| Area | Gardens (Easy / Medium / Hard / Expert) | Flat 10 per garden | Paid by difficulty | Plus start and chapters |
| --- | --- | --- | --- | --- |
| Rose Bed | 3 / 24 / 13 / 10 | 500 | 646 | **856** (60 + 646 + 150) |
| Orchard | 0 / 23 / 11 / 16 | 500 | 704 | 854 |
| Mushroom Glade | 1 / 26 / 17 / 11 | 550 | 726 | 876 |
| Moon Meadow | 1 / 24 / 16 / 14 | 550 | 752 | 902 |
| Koi Pond | 0 / 26 / 14 / 15 | 550 | 756 | 906 |
| Old Greenhouse | 0 / 25 / 13 / 17 | 550 | 772 | 922 |

For areas after the Rose Bed, the last column is the garden pay plus 150 for chapters (no starting
coins). Doublers, leaves, dailies and replays come on top.

## Spending: what coins build

Each island has its own catalog of pieces, placed on **fixed spots** that glow when you can plant
there (decided). Tapping a spot opens a sheet of **the pieces that fit it**, and the player chooses:
- A bed spot might offer a rose bed, a bloom bed or a seedling bed.
- A corner spot might offer a fruit tree, a topiary or a lamp.
- A wall might offer a window or a lit arch.

Fixed spots keep every island looking designed and keep the placement rules true
(`garden-worlds.md`, section 8), since every option is checked on its spot. The choice makes each
player's island their own.

Proposed details, to confirm with the mock:
- Options on one spot cost about the same, so the choice is about taste, not price.
- Changing a planted spot later is allowed. A piece you've owned before can go back for free, and
  a new one costs its price.

| Band | What | Price range (Rose Bed) | Share of the island's total |
| --- | --- | --- | --- |
| **Restore** | The island's bones, one unlocking per chapter: the path, the stairs, the bridge planks, the pool, the lamps along the path | 30 to 60 | About 15% |
| **Grow** | Beds, trees, hedges, the bench and cat, more lamps. Each repeat of a piece costs a little more than the last (the second bed 50, the third 60) | 40 to 90 | About 55% |
| **Wonders** | One to three showpieces: the waterfall, the rose gateway, the lantern string | 120 to 200 | About 30% |
| **Land** | Later islands only: extend a terrace to open more spots | Priced like a Wonder | On top |

**How big each island's catalog is.** Its full price is about **1.4 times what its main path
pays.** For the Rose Bed that's about 1,200 coins against 856 earned:
- **Every player builds a lot.** The restore pieces and most of the grow pieces are affordable from
  the main path alone, so the island always looks alive.
- **Finishing an island takes more than its gardens.** Dailies, leaves, replays, doublers or the
  next area's gardens make up the rest. That is the "hard" Michael asked for.
- **Later islands cost more as they pay more**, so coins never pile up again.

**Pieces unlock by chapter.** Even a rich player can't buy everything on day one, so there is
always something new after each chapter.

**What coins never buy:** hints, puzzle progress, friends (they're earned), or anything that
changes a puzzle.

## Do coins ever gate the puzzles? (decided: no, option A)

| Option | How it plays | For | Against |
| --- | --- | --- | --- |
| **A. No gate** (recommended) | Gardens unlock by solving alone. Building is the reward layer | Never blocks a player who just wants puzzles. Safe for portals and children. Keeps the hint ratchets meaningful | Some players may ignore building (the sim can tell us how many) |
| **B. A soft gate** | The bridge to the next island needs its planks, a restore piece priced so the main path always covers it twice over | Every player sees how buying works, and the bridge becomes a small moment | Adds one tap before the next island. Must never block, so it's barely a gate |
| **C. A real gate** | The next island opens only when a share of this one is built | Strong pull to earn | Blocks puzzle players behind coins. Feels like a mobile grind. Pushes toward paying |

**Decided: A.** Every garden has one solution, so solving alone moves a player on. B stays only as
an idea for a small moment if playtests show players skipping the building; it would never block
the next island. C is ruled out.

## Targets the simulation should check

These would sit beside the hint-economy ratchets in `tests/economy.test.ts`. They measure "hard but
fair":

1. **A first purchase comes quickly:** at least 90% of players can buy their first piece by their
   third garden (the 60 starting coins plus two solves).
2. **The basics are never out of reach:** at least 90% of players who finish an area have bought
   all its restore pieces by then.
3. **Finishing an island is a little hard, not too hard (decided):**
   - main-path coins alone (with no extras) never finish an island's full set by the end of its
     own gardens;
   - at least half of the players who use the extras at the assumed rate (some dailies, some
     replays, the doublers they choose) finish it by the end of its gardens;
   - at least 80% of all players finish it by the end of the next area.
4. **Coins don't pile up:** a typical player never ends an area holding more than a quarter of
   what that area paid while pieces are still unbought.
5. **Building never costs a puzzle:** the hint ratchets hold unchanged.

## What the simulation needs

- **Settings:** `PLAYER_CONFIG.economy` gains the solve pay by tier, the leaf bonus, and a catalog
  per area (price, band, unlocking chapter).
- **Each simulated player gets a builder policy:**
  - restore pieces first;
  - then the cheapest piece they want;
  - then save for a wonder.
- **Optional earning per profile:** whether the player does dailies and how often they replay, as
  assumptions to refit later from real data.
- **Reports:** a new panel in the difficulty report for coins over time, the share of each island
  built, and coins held.

## Questions for Michael

All answered (2026-12-11): pay by difficulty, no gates, no real money, the extra coin sources, the
garden doubler, fixed spots with a choice on each, and "a little hard, not too hard". The exact
prices and rates come from the simulation and the Rose Bed mock.

## Order

- [x] Michael's first answers (2026-12-11): pay by difficulty, no gates, no paid coins.
- [x] The rest (2026-12-11): the extra coin sources, the garden doubler, fixed spots with choices, a little hard.
- [ ] Mock the planting flow on the island: a glowing spot, the sheet of pieces that fit it with
      prices, choosing one, and the piece landing. Also the garden doubler on the complete card.
      Round 2's *A · planting* board is the start.
- [ ] Price the Rose Bed's catalog piece by piece.
- [ ] Extend the simulation and report. Tune until the targets hold. Add the targets to
      `tests/economy.test.ts`.
- [ ] Build it with the island home (its own build plan). Saves for planted pieces are validated,
      and the change gets a `/security-review`.
