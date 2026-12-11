# Coins that build the islands: the economy proposal

**Status:** decided (2026-12-11, see below), and being built (slices 3 and 4 of the island home
plan). The extras' amounts are first estimates, held to the simulation's targets by
`tests/economy.test.ts`.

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
4. **Extra coin sources are in:** the no-hint leaf, the daily garden and the welcome-back gift.
   (Replays were in too, until Michael dropped them on 2026-12-11: no replays at all.)
5. **An optional video can double a garden's coins**, offered now and then on the complete card,
   beside the chapter bonus doubler that exists today. Both stay, even when a chapter's last garden
   offers both at once (Michael, 2026-12-11).
6. **Fixed spots, with a choice on each.** Each island has fixed spots, and each spot offers a few
   pieces that fit it. The player builds the island by choosing what goes where.
7. **A little hard, not too hard.** The main path alone builds most of an island. Finishing it needs
   some of the extra coins (dailies, leaves, doublers).
8. **Prices come from method D** (chosen after the planning model): pick the outcome, half of all
   players finishing an island by the end of its own gardens, and let the model search each
   island's price. About 1,450 coins for the Rose Bed at today's assumptions (1,515 until replays
   were removed).
9. **Fast players lag one island behind, by design.** The daily garden and the welcome gift stay
   per day: they are the return loop for most players. Fast players finish each island during the
   next one, and an unfinished island gives them a reason to come back between content updates.
   - The home screen opens on the island being played, and buying there comes first.
   - Older islands with pieces left show a quiet "3 pieces left" on the chain map, never a nag.
10. **A clean-chapter bonus of 100 coins** for finishing a whole chapter without a hint. It is a
    skill reward, earned mostly by skilled players. In the model it lets about a fifth of skilled
    players finish the Rose Bed on time, for about 3% on prices. It is paid only when the chapter
    finishes: a leaf earned later doesn't make a finished chapter clean after the fact,
    and saves from before leaves existed start with none. The model pays it the same way.
11. **Swapping a planted look is free.** A player can change any spot to another look that fits it,
    at no cost, whenever they like. The choice never feels final, and it costs nothing to balance.
12. **Each island's hero and signature pieces are free and already placed** (the Rose Bed's cottage,
    cone trees and burrow doors), so a new island has character before the first coin is spent.
13. **The garden doubler doubles the whole garden's coins**, the no-hint leaf included (+19 on a
    Hard garden with a leaf).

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
| **Clean chapter** | **Decided:** 100, once per chapter, when every garden in it was solved without a hint | A challenge that rewards skill, and lets the best players keep pace without making the islands cheap for everyone |
| **No-hint leaf** | **Decided:** +5 the first time a garden is solved without a hint (the "mastery mark" in the rewards plan) | Rewards skill without punishing hints |
| **Daily garden** | **Decided:** 25 a day, plus a little more on a streak (the gentle streak in the rewards plan) | The return loop: a reason to open the game tomorrow when the island is nearly done |
| **Replay a finished garden** | **Removed** (Michael, 2026-12-11): no replays at all | Was 3 coins, at most 10 a day |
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
coins). Doublers, leaves and dailies come on top.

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
- **Finishing an island takes more than its gardens.** Dailies, leaves, doublers or the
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
   - at least half of the players who use the extras at the assumed rate (some dailies, the
     doublers they choose) finish it by the end of its gardens;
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
- **Optional earning per profile:** whether the player does dailies, as
  assumptions to refit later from real data.
- **Reports:** a new panel in the difficulty report for coins over time, the share of each island
  built, and coins held.

## The planning model (2026-12-11)

`node scripts/economy-model.ts` plays 8,000 simulated players day by day through the launch
pack's main path and writes `reports/build-economy.json`. The pack is 8 islands, each of 5
chapters of 10 or 11 gardens.

What it models:
- **Players:** the four player profiles in `PLAYER_CONFIG`, with their skill, speed and ad
  willingness.
- **Garden time:** each garden's stored tier and time estimate.
- **Earning:** every coin source decided above.
- **Spending:** a catalog for each island of 5 restore pieces, 15 grow pieces and 3 wonders,
  unlocking chapter by chapter. Players buy restore pieces first, then the cheapest grow piece, and
  save up for wonders.

What it assumes:
- **Habits:** each profile's minutes a day, days a week, daily-garden habit, replays and ad take
  are guesses (`MODEL.habits`). Each player draws their own habits around them, so some never
  touch the extras.
- **No churn:** it only models players who keep playing.

It is a planning tool. Once a method is chosen, the catalog and targets move into `PLAYER_CONFIG`
and the simulator, as the Order below says.

### What a player earns

On the Rose Bed, a casual player's coins come from:

| Source | Coins |
| --- | --- |
| Gardens (by difficulty) | 661 |
| No-hint leaf | 175 |
| Daily garden | 162 |
| Chapter bonuses | 150 |
| Clean chapters | 39 |
| Welcome-back gift | 107 |
| Garden doubler | 67 |
| Chapter doubler | 67 |
| Starting coins | 60 |
| Replays | 50 |
| **Total** | **about 1,540** |

This table is the planning model as it stood on 2026-12-11, replays included. Replays were removed
later that day; the shipped simulation's current numbers are in `docs/design/world-economy.md`.

The main path alone (start, gardens and chapters) pays 856 on the Rose Bed and 854 to 922 on each
later island. The extras add about 70% on top for a casual player. The no-hint leaf is the biggest
extra, so its amount matters most.

### Four ways to decide what a full island costs

| Method | How the price is set | Rose Bed price | Share who finish an island by the end of its gardens | Verdict |
| --- | --- | --- | --- | --- |
| **A. A multiple of what the gardens pay** | Price = the island's main-path pay × a dial. The model tried 1.35, 1.5, 1.65, 1.8 and 2.0 | 1,155 at 1.35× | 98% at 1.35×, 76% at 1.5×, 57% at 1.65×, 34% at 1.8×, 16% at 2× | Simple and transparent, but blind to the extras: change a daily amount and the feel changes silently |
| **B. A reference player** | Price = what the median casual player (with extras) earns while playing that island | 1,485 | About 43% | An easy story ("a typical player finishes on time"), but it rests on one persona's guessed habits |
| **C. A time budget** | Price = coins earned in the island's play time plus 40% more | 2,170 | About 1% | Rejected. Play time varies hugely between players, so it priced islands far too high |
| **D. Work back from the outcome** (chosen) | Pick the outcome (half of all players finish an island by the end of its own gardens) and let the model search each island's price | 1,435 (1,480 with the clean-chapter bonus, 1,515 once the doubler covers the leaf, 1,450 once replays were removed) | 50% by design | Says "a little hard, not too hard" directly. The same targets become the economy test. Re-tunes itself when content, amounts or real data change |

The comparison above was run before the clean-chapter bonus was added and before the doubler
covered the leaf. With both, at today's assumptions: method A's multiples land a few points easier
(99% on time at 1.35×, 87% at 1.5×, 71% at 1.65×, 44% at 1.8×, 21% at 2×); B prices the Rose
Bed at 1,540 (45% on time); and C at 2,230 (about 1%). The verdicts are unchanged.

D's prices for all eight islands, at a 50% on-time target, with the clean-chapter bonus and a
garden doubler that doubles the leaf too (decision 13):

This table predates the removal of replays (Michael, 2026-12-11). D's prices since then: Rose Bed
1,450, Orchard 1,435, Mushroom Glade 1,525, Moon Meadow 1,585, Lantern Walk 1,470, Koi Pond 1,570,
Stone Bridge 1,520, Old Greenhouse 1,510 (`reports/build-economy.json`, `docs/design/world-economy.md`).

| Island | Price | Main path pays | On time: all players | Newcomer | Casual | Puzzler | Expert | By the next island's end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rose Bed | 1,515 | 57% | 51% | 69% | 56% | 21% | 19% | 100% |
| Orchard | 1,520 | 56% | 51% | 74% | 57% | 14% | 13% | 100% |
| Mushroom Glade | 1,585 | 55% | 50% | 75% | 56% | 12% | 6% | 100% |
| Moon Meadow | 1,645 | 55% | 51% | 77% | 57% | 11% | 4% | 99% |
| Lantern Walk | 1,570 | 55% | 51% | 77% | 57% | 10% | 3% | 96% |
| Koi Pond | 1,585 | 57% | 51% | 77% | 57% | 10% | 2% | 92% |
| Stone Bridge | 1,585 | 57% | 50% | 75% | 58% | 9% | 2% | 88% |
| Old Greenhouse | 1,525 | 60% | 51% | 71% | 60% | 10% | 3% | 51% (the last island: built at all) |

Later islands are harder to play clean, so fewer skilled players finish them on time. That is the
lag decided above (decision 9). The playtest will show whether it feels right.

Across all four methods:
- Every player can buy a first piece within 3 gardens.
- Players who skip every extra never finish an island by its end, as decided.
- At the end of an island with pieces still unbought, a typical player holds at most about 80
  coins (15 to 55 under B and D, none under A), so coins no longer pile up.

As a multiple, D comes out at about 1.7 times what each island's gardens pay. A's dial is a good
check on it.

### What the model shows that we need to decide

1. **Fast players outrun the daily coins** (decided: they lag one island, plus a clean-chapter bonus; see decisions 9 and 10). The daily garden and the welcome gift pay per day, not
   per garden. A puzzler finishes the Rose Bed in about 6 days and an expert in 3, against 14 for a
   casual player and 35 for a newcomer. So fast players almost never finish an island on time
   (puzzlers 3 to 7%, experts 0%). They do finish it during the next island.
   - **Accept it:** fast players care most about puzzles, and their islands catch up one behind.
   - **Rebalance:** move value from per-day extras (welcome, daily) to per-garden ones (the leaf,
     garden pay). Fast players then keep pace, and slow players lose a little of their edge.
2. **The leaf is big.** At 5 coins it pays more than the daily garden. Halving it would lower every
   price D finds by about 6%.
3. **The habits are guesses.** Days a week, daily-garden and ad take drive the extras, so they
   drive the prices. They should be refit from the playtest's analytics before launch. Method D
   re-runs in seconds when they change.

## Measuring it

There is no database. The data comes in stages (`docs/references/analytics.md`):
1. **Playtests:** each player's play log stays in their own browser storage. Playtesters copy it
   from Settings → Play log and send it back.
2. **Portal launch:** the same events go to the portal's analytics. Before then, check which
   custom events each portal's dashboard actually shows, and its consent rules.
3. **Only if portal dashboards fall short:** a small pipeline of our own.

The model's habits are refit from these events. The events the building economy adds (new coin
reasons, including `clean`, `offer`, `build`, `daily`, `session_start.online`) are listed in the analytics doc and
are built with the coin sources.

## Later: players going offline to avoid ads (Michael, 2026-12-11)

To think through before launch. What holds today, and the leanings so far:

- **What going offline does now.** A rewarded ad that fails credits nothing
  (`docs/references/rules.md`), so offline players simply don't get the doublers or the extra hint
  video. A midgame ad that fails must let play go on, never freeze it. So going offline only skips
  midgame ads.
- **On portals** the game and the ad SDK load from the portal, so a player has to go offline
  mid-session to dodge ads. It's probably rare; `session_start.online` will tell us.
- **On iOS** the app works fully offline, so playing ad-free offline is easy.
- **Options:**
  - Accept it: those players still see ads whenever they're online, and the genre lives with this.
  - Point them to the "remove ads" purchase the project plan already has.
  - Offer the doublers only when an ad can actually load, so an offline player never sees a broken
    button.
- **What not to do:** punish offline play (lockouts, coins that won't count). That breaks "cozy,
  not compulsive", and it would hurt players with poor connections, not only ad dodgers.

## Questions for Michael

All answered (2026-12-11): pay by difficulty, no gates, no real money, the extra coin sources, the
garden doubler, fixed spots with a choice on each, and "a little hard, not too hard". The exact
prices and rates come from the simulation and the Rose Bed mock.

## Order

- [x] Michael's first answers (2026-12-11): pay by difficulty, no gates, no paid coins.
- [x] The rest (2026-12-11): the extra coin sources, the garden doubler, fixed spots with choices, a little hard.
- [x] Mock the planting flow on the island: a glowing spot, the sheet of pieces that fit it with
      prices, choosing one, and the piece landing. Also the garden doubler on the complete card
      (canvas, Garden home, round 6, 2026-12-11).
- [x] A planning model to compare pricing methods (`scripts/economy-model.ts`, 2026-12-11).
- [x] Choose the pricing method: D (Michael, 2026-12-11).
- [x] The events to measure it, planned in `docs/references/analytics.md` (2026-12-11).
- [x] The fast-player question: they lag one island by design, and a clean-chapter bonus of 100 (Michael, 2026-12-11).
- [x] Price the Rose Bed's catalog piece by piece: 23 spots, 1,515 coins (`apps/game/src/state/island/catalog.ts`,
      2026-12-11). The model checks it: 47% on time (49% before the model's daily garden waited for
      chapter 1, as the game offers it), first purchase within 3 gardens. The method and
      the lessons for later worlds are in `docs/design/world-economy.md`.
      Repriced to 1,450 when replays were removed (Michael, 2026-12-11): D's re-search, the 65
      taken off chapter 5 spots; 51% on time.
- [ ] Price the other launch islands the same way (`docs/design/world-economy.md`, section 9).
- [x] Extend the simulation. The targets hold at today's amounts and are in
      `tests/economy.test.ts` (`packages/core/src/building.ts`, 2026-12-11). The report panel
      (coins over time, share built) is still to do.
- [x] Build it with the island home (slices 3 and 4 of `docs/plans/2026-12-11-island-home.md`). Saves for planted pieces are validated,
      and the change gets a `/security-review` (done with slice 4, 2026-12-11: no findings).
