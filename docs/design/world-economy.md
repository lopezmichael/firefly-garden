# Pricing a world: what we learned from the Rose Bed

How to price a garden world's pieces, written up after pricing the first one (the Rose Bed,
2026-12-11). Use it for every world after it: the launch islands still to be priced and every
area added later. It sits next to `docs/design/garden-worlds.md`, which covers how a world looks
and where pieces may go. This file covers what those pieces cost and when they open.

- **Status:** the Rose Bed is priced (`apps/game/src/state/island/catalog.ts`) and checked in the planning
  model (`scripts/economy-model.ts`, output in `reports/build-economy.json`). The other islands
  still use the model's generic catalog shape. In the game the catalog only decides what grows
  on the island as chapters finish (`grownSpots`); prices and planting are not live yet.
- **Decisions and their reasons:** `docs/plans/2026-12-11-building-economy.md`. This file
  turns them into a method and adds what the numbers taught us.
- **Design source:** the "Garden home" page of the design canvas
  (https://claude.ai/artifact/JYTEsJmpHaWKATru6UMvDG), round 6. Its boards are *Planting 1–3*,
  *The garden doubler* and *The Rose Bed catalog*.

## 1. The rules we price by (decided)

These come from Michael's decisions, and every world follows them.

| Rule | What it means for pricing |
| --- | --- |
| Coins never gate a puzzle | A price can only slow the garden, never the game. That makes a tight economy safe: a player who is short still keeps playing |
| No paid coins; ads pay for the game | All coins are earned. The only boost is the optional garden doubler ad. No price may assume a purchase |
| Pay by difficulty: Easy 8, Medium 10, Hard 14, Expert 20 | A world's earnings depend on its tier mix, so **every world gets its own price** (section 3) |
| "A little hard, not too hard" | Puzzle coins alone never finish an island. The extras (leaf, daily garden, doubler, clean chapter) have to make up the gap |
| Method D: work back from the outcome | Half of players should finish an island's garden by the end of that island's own puzzles. The price is whatever makes that true |
| Fixed spots with a choice of looks | The **price belongs to the spot**. Every look that fits a spot costs the same |
| Swapping a planted look is free | A look is never a sunk cost, so no price has to cover second thoughts. Only the spot is bought, once |
| Hero and signature pieces are free and already placed | They stay out of the catalog and its total |
| The garden doubler doubles the whole garden's coins, the leaf included | The model counts the doubled leaf. Changing the doubler's reach means re-running D |

## 2. The method, step by step

1. **List the spots from the island's layout.** Spots are the fixed places the art leaves free,
   and they follow the placement rules in `garden-worlds.md` (section 8). The Rose Bed has 23.
   Aim for 20 to 25. Fewer makes each purchase feel slow, and more makes the sheet tedious.
2. **Mark what is not for sale.** The hero building and the world's signature pieces are
   pre-placed and free. On the Rose Bed those are the cottage, the cone trees and the burrow
   doors. They give a new island its character before the first coin is spent.
3. **Get the island's total from method D.** Run `node scripts/economy-model.ts` and read the
   island's D price. Never copy another island's total (section 3).
4. **Split the total into bands.** Use the Rose Bed's shares (section 4) as the starting point.
5. **Spread the spots over the island's chapters** so the unlock curve looks like section 5:
   generous early, tight at the end.
6. **Put prices in ladders.** Within a kind of piece, each new one costs a little more than the
   last (section 4).
7. **Check it in the model** against the gates in section 6. Change unlocks before prices.
8. **Record it** in `apps/game/src/state/island/catalog.ts`, and lay its spots out on the island's
   tiles beside it (`rose-bed.ts` for the Rose Bed; a test keeps the two in step). Add the round's
   boards to the canvas.

## 3. Every world has its own total

The tier mix changes from island to island, so the coins a player earns do too. Method D's
totals for the launch islands:

| Island | Gardens | Easy / Medium / Hard / Expert | Puzzle coins | D price |
| --- | --- | --- | --- | --- |
| Rose Bed | 50 | 3 / 24 / 13 / 10 | 646 | 1,450 |
| Orchard | 50 | 0 / 23 / 11 / 16 | 704 | 1,435 |
| Mushroom Glade | 55 | 1 / 26 / 17 / 11 | 726 | 1,525 |
| Moon Meadow | 55 | 1 / 24 / 16 / 14 | 752 | 1,585 |
| Lantern Walk | 55 | 1 / 25 / 20 / 9 | 718 | 1,470 |
| Koi Pond | 55 | 0 / 26 / 14 / 15 | 756 | 1,570 |
| Stone Bridge | 55 | 0 / 27 / 13 / 15 | 752 | 1,520 |
| Old Greenhouse | 55 | 0 / 25 / 13 / 17 | 772 | 1,510 |

"Puzzle coins" means the pay for each garden's tier, before any extras.

What this shows:

- **Puzzle coins cover under half of an island.** On the Rose Bed, 646 of 1,450 coins come from
  puzzles. The rest comes from the extras, which is what "a little hard" means in numbers.
- **Totals barely grow.** Later islands pay more per garden, but D's prices stay between 1,435
  and 1,585. On its own the model doesn't inflate prices: they track what players actually earn.
  Don't push later islands up by hand to make them "feel bigger". Show that with bigger pieces
  instead.
- **The price follows earnings, not time.** Method C (time spent × a rate) was rejected because
  it charges slow players more. Pricing by coins earned treats a slow player and a fast one the
  same, garden for garden.

## 4. Shape of a catalog

The Rose Bed's 1,450 coins, split into three bands:

| Band | What it is | Spots | Coins | Share |
| --- | --- | --- | --- | --- |
| Restore | Mends the island: path, stairs, lamps, pool, the bridge landing (the bridge itself is built by the world flight) | 5 | 210 | 14% |
| Grow | Fills it: beds, trees, nook, pots, walls, pond friend, border | 15 | 855 | 59% |
| Wonder | The big saves: waterfall, gateway, lantern string | 3 | 385 | 27% |

- **Restore is cheap and comes first.** The first spot (the path, 30) costs less than the 60
  starting coins, so a player can plant on their first visit. Restore pieces also make the
  island look cared for quickly. That is the hook.
- **Grow is most of the catalog and most of the choice.** Every grow spot offers two or three
  looks, so this is where the island becomes the player's own.
- **Wonders are rare and few.** They open in chapters 2, 4 and 5, each a little dearer than the
  last (110, 135, 140). They give players something to save for, and they make the
  island's end feel like an event.
- **Ladders within a kind.** Beds 45 → 55 → 65 → 75; trees 40 → 50 → 60 → 70 → 80. The
  first of each kind is affordable at once, and the later ones ask for a few more gardens. Steps of
  about 10 coins (one Medium garden) read as fair.
- **Round prices to 5.** Odd numbers suggest a precision we don't have.

## 5. The unlock curve: generous early, tight at the end

The design canvas's catalog board shows this curve. For the typical (median casual) player: coins
earned by each chapter's end, against the price of every spot open by then:

| Chapter end | Earned | Open so far | Earned ÷ open |
| --- | --- | --- | --- |
| 1 | 284 | 115 | 2.5 |
| 2 | 553 | 440 | 1.26 |
| 3 | 870 | 710 | 1.23 |
| 4 | 1,161 | 1,080 | 1.08 |
| 5 | 1,436 | 1,450 | 0.99 |

- **Chapter 1 leaves a big surplus on purpose.** A new player can plant everything that's open,
  feel rich, and carry coins into chapter 2's first wonder.
- **The ratio should only fall.** If a middle chapter dips below the next one, players hit a
  wall mid-island and then a glut. Move a spot to a later chapter rather than changing its price.
- **The last chapter lands close to 1.0.** That is where "a little hard" lives: the typical
  player finishes only if they used some of the extras.
- **When a rule changes earnings, re-run D and put the difference late.** Doubling the leaf
  raised the Rose Bed's price from 1,480 to 1,515. The extra 35 went onto chapter 4 and 5 spots
  (the chapter 4 wonder, the lantern string, the bridge, the far tree, the cliff wall and the
  border), so
  chapters 1 to 3 stayed as generous as before. Dropping replays (Michael, 2026-12-11) lowered it
  again, to 1,450: the 65 came off chapter 5 (the bridge landing, the far tree, the cliff wall, the border
  and the lantern string).
- **Spots that are built on other spots open after them.** The waterfall pours from the pool,
  and the pond friend lives in it, so the pool opens in chapter 2 and both of them later. The
  gateway stands on the path, and the lamps and the stairs line it. Each spot lists what it `requires`, and a test checks
  the chapters. The first Rose Bed draft had the waterfall in chapter 2 and the pool in
  chapter 4. Nobody noticed until the spots were laid out on real tiles.
- **Open spots set the pace, prices set the total.** To fix a bad curve, change unlocks first.
  Change prices only when the total itself is wrong.

## 6. Gates a catalog must pass in the model

| Gate | Rose Bed result |
| --- | --- |
| About half of all players finish the island by the end of its own gardens (method D's target; 45 to 55% is fine) | 51% |
| Every simulated player's first purchase comes within 3 gardens | 100% |
| The typical player's earned ÷ open ratio never rises from one chapter to the next, and ends between 1.0 and 1.1 | 2.5 → 0.99 (a hair under since the daily garden waits for chapter 1, as the game offers it; 14 coins short) |
| The catalog's total equals D's price for the island | 1,450 = 1,450 |

The four profiles finish at very different rates, and that is expected:

- **Newcomers** finish most often (70%). They play slowly and take the daily garden, so they
  earn more coins per garden.
- **Casual players** finish 51% of the time.
- **Puzzlers and experts** finish only about 30% of the time. They race ahead and finish
  their islands one behind. That was Michael's call (2026-12-11): the chain still welcomes them,
  and the clean-chapter bonus (100 coins) narrows the gap. In the model before the doubler covered
  the leaf, they finished 7% and 0% of the time without it, and 21% and 21% with it.

## 7. Planting UX rules that pricing relies on

These come from the round 6 mock, and pricing assumes them.

- **Swapping is free.** Tapping a planted spot reopens its sheet, where the other looks show
  "Swap" in place of a price.
- **A spot glows only when you can afford something for it.** Unaffordable spots stay plain
  grass. The island never looks like a to-do list, and a glow always means "you can do this now".
- **One sheet per spot**: the looks that fit, one price, your balance and what is left after,
  and "Not now". Because the looks cost the same, the choice is about taste.
- **The garden doubler** shows on about one garden in five, never twice in a row. It is an
  outlined button under the coins on the complete card, and Next garden stays the main button.
  The model counts it at that rate, so showing it more often would make every price too low.

## 8. Mistakes we made in the model (don't repeat them)

- **Measure "on time" by progress, not days.** A player who finishes their gardens on the same
  day they reach the next island would count as late if you go by days. Compare the garden where
  the island was finished with the island's last garden.
- **Divide only by players who got there.** A share of players who "finished by the next
  island's end" has to leave out players who never reached it.
- **`Infinity <= Infinity` is true.** An island never finished (stored as `Infinity`) counted as
  finished on time until we filtered it out.
- **Fix the seed and check that a rerun gives the same output** (`cmp` on two reports).
  The model is a planning tool, and an output that drifts can't be compared between rounds.

## 9. Pricing a new world: checklist

- [ ] The island's layout passes `garden-worlds.md`'s placement rules, and its spots are listed with tile positions.
- [ ] Its hero and signature pieces are marked free and pre-placed.
- [ ] The model has been run, and the island's D price read from it.
- [ ] Bands are near 15 / 60 / 25%, with three wonders at most.
- [ ] Ladders rise within each kind, and every price is rounded to 5.
- [ ] Every spot opens no earlier than the spots it is built on (`requires`).
- [ ] The first spot costs less than a new player has on reaching the island.
- [ ] Unlocks keep earned ÷ open falling and ending between 1.0 and 1.1.
- [ ] The gates in section 6 pass.
- [ ] The catalog is recorded in `apps/game/src/state/island/catalog.ts`, and its boards are on the canvas.
- [ ] Every look in the catalog has its art in the tile kit (`garden-worlds.md`, section 5), or is added to it.

## 10. Open questions

- **What players who finish everything spend coins on.** Players who finish every island will
  pile up coins. A small sink could fix that: seasonal looks, or recolouring a spot.
- **Areas added after launch** are likely to be harder. D will price them from their own tier
  mix. Check that a returning player who has saved coins doesn't buy a whole new island on day
  one: cap the number of spots open in its first chapter.
