# The Mushroom Glade: the third world

Bring in the third area: chapters 11 to 15 (55 gardens, already in the launch pack), the first
twist (mushrooms) on the board, the Mushroom Glade island, and the world flight from the Orchard.
It follows the Orchard plan's shape (`2026-12-11-orchard.md`): play first, then design, then
planting. Read `docs/references/rules.md` (the mushroom), `docs/design/assets.md` (the mushroom
cluster), `docs/design/garden-worlds.md` (look and placement) and `docs/design/world-economy.md`
(pricing) first.

## Decisions to ask Michael

Recommendations first. Record each answer here before the slice that needs it.

1. **The mushroom on the board (before A2).** assets.md specifies a cluster: a broad rust cap with
   gills and a frilled ring (the number sits on it), a lilac cone, a bolete and tiny caps, with
   moss. When the mushroom is happy it shows gold speckles and spores; with too many fireflies they
   all slump. Its four side tiles glow on its first garden and in hint reasons. Recommended: draw
   that, on two or three options for the counting glow, and Michael picks, as he did with the
   hero tree.
   **Michael's pick (2026-12-12, after four rounds in `art/glade/board-mushroom/`):** the cluster
   seen from above at the tiles' own angle (round 3, take C): caps foreshortened on short stems,
   shadows straight down like the firefly's, a crescent of gills under each front rim, with more
   pale spots on the great cap. The front view sat oddly beside the flat glows, and tipping caps
   over for "too many" didn't work: instead every cap shrivels where it stands, grey and creased
   on a sagging stem, and the moss wilts (round 4). The counting glow is **spore drifts**, rising
   off the mushroom's own cap as a soft plume (a faint mist and loose specks, seeded, curling a
   little) that widens and fades across each side tile, drawn as an
   overlay above the tiles and below the clue's number and dots (round 4).
2. **The Glade's shape (new, before B1).** Michael saw every island tier up to a hero in the back
   corner and asked for variety (2026-12-12). Four shapes were mocked (`art/worlds/`: a fairy ring,
   a sunken glade, a forest floor, a long island).
   **Michael's pick (2026-12-13): the fairy ring.** Flat and round, a ring of glowing water round
   an islet in the middle where the hero stands, the path crossing on stepping stones.
3. **The Glade's hero (B1).** garden-worlds.md names a giant glowing mushroom. Recommended: three
   or four takes on it on the Glade's terrace (a mushroom house, a ring of giants, one great cap
   over a hollow log), and Michael picks.
4. **The Glade's friend.** garden-worlds.md section 10, question 4. Recommended: ask with the B2
   mock (a snail is the Rose Bed's prop already; a toad, a dormouse or a moth are candidates).
5. **Ship it playable first, as with the Orchard?** Recommended yes: slice A plays c11 to c15 with
   the island shown but not plantable, and slice C makes it plantable.

## What already exists

- **Gardens:** `c11` to `c15` in `levels/launch.json` and `levels/manifest.json`, 11 each, graded
  and held to every pack ratchet. `c11` debuts mushrooms with its own intro line ("A mushroom counts
  only its four side tiles, never the diagonals.").
- **Core:** `buildBoard` makes `mushroom` cells: they block light and carry a number for their 4
  side tiles. `evaluate`, `solve`, `grade` and hints handle them. The mushroom experiment's data
  is in `reports/archive/mushroom-experiment-2026-11-12.json`.
- **Game:** `describe.ts` names a mushroom for screen readers, and the journal sketches one as a
  bush. The board view (`view/board.ts`) draws bushes only: **a mushroom cell has no art yet.** (Slice A1 adds it.)
- **The home:** the chain ends at the mystery islet, `CHAIN[2]` (`state/island/chain.ts`). The
  island kit has mushroom caps (`--ff-isle-cap`, `--ff-isle-cap-lo`). The plantable islands
  (`HOMES`), the per-island save, the shared builders (`state/island/build.ts`) and the economy test
  are all general since Orchard slice C: a new island is mostly data, pieces and prices.

## Slices

### A. The Glade plays (no planting yet)

1. [x] **Mushroom art on the board.** A baked mushroom cluster per cell size (`view/art/mushroom.ts`), in new
   twist tokens (`--ff-mushroom-*` and `--ff-spore*` in theme.css and `view/tokens.ts`, contrast-ratcheted where the
   number sits). It has three states: wanting, happy (dots fill; spores puff at the solve) and too many (the caps
   shrivel grey, as decision 1 picked), each landing under reduced motion. The number reads at 320 px.
   Checked on c11's first garden in a local build that loaded c11 (not committed; A4 loads it).
2. **The counting area.** The four side tiles glow on c11's first garden and whenever a hint's
   reason names a mushroom. Diagonals never glow: that is the whole lesson.
3. **Hints and words.** Hint reasons and status lines say "mushroom" and "its four side tiles".
   The X tip and the conflict words cover a mushroom. Check every hint kind on a mushroom board.
4. [x] **Play c11 to c15.** `PLAYED_CHAPTERS` gains them (`apps/game/src/build.ts`), and the
   card lines and the ending move to c15. The hint-economy gates hold over 155 gardens, and the
   hint model matches the game's hints on mushroom boards (the 95% kind gate).
   *Done 2026-12-12:* every gate held with no fix to the hint model. On the Glade alone, hint kind
   matches 98.6% of positions and exact tiles 53.6%. The journal presses a mushroom as a mushroom.
   Until A5 the home stays on the Orchard while c11 to c15 play.
5. [x] **The world flight Orchard → Glade.** The Glade takes the mystery islet's place in `CHAIN`
   (shown blurred and planned until reached), a new "???" islet moves on up, and the bridge's
   landing is the Orchard's far landing (`landing`, at (0, 2), turned). `worldsSeen` and the c10
   card's "Build the bridge" follow the Orchard's pattern.
   *Done 2026-12-12:* the Glade's playable form is a stand-in (`state/island/glade.ts`), as the
   Orchard's was before its design: a 7 x 7 grid with its front corner cut, a 3 x 3 terrace at the
   back, the path and stairs up from the bridge's foot, five stones, lamps and cone trees, and a
   round tree in the hero's place. No spots, no friend. It sits at (-8, -11, 120), so the bridge
   runs four tiles along i like the Rose Bed's runs along j. The islet moved to (-8, -18, 180), its
   ghost bridge leaving the Glade's terrace along j. Its palette is section 6's, as
   `--ff-world-glade-*`. The placement rules moved one cone tree that hid a lamp.
6. [x] **Evidence:** e2e for a mushroom board (solve by taps, a hint naming a mushroom, the glow, the
   card height with the intro line), screenshots at 320, 360 and desktop, reviews, docs.
   *Done 2026-12-12:* one browser test covers all four at 320 px (the card-height test already shows
   every mushroom line at 320 and 360). Turning the teaching glow off fails it. Screenshots at 320,
   360 and 1280 showed no page errors; c11's third garden is the first whose opening hint names a
   mushroom. Seen in passing: on desktop the moon sits over the chapter's progress dashes in every
   chapter, not only the Glade's (not fixed here).

### B. Design (Michael approves)

1. **Hero options** on the Glade's terrace, in its palette (teal, glowing caps). Four drawn on the
   stand-in's terrace (`art/glade/hero/`); to redraw on the fairy ring's islet before Michael picks.
2. **The whole island mock** (`art/glade/`, like `art/orchard/`): layout, hollow-log burrow
   doors, the friend, about 23 spots in three bands with their looks, and the chapters that open
   them. Run the full `checkIsland` on the mock, not only `checkLayout` (the Orchard's mock hid a
   well behind a pear).
3. **Michael picks**; record it here and in garden-worlds.md.

### C. Plantable

1. `state/island/glade.ts` from the mock with the shared builders, its new pieces in
   `view/island/props.ts`, its palette in theme.css, and a `HOMES` entry with its catalog.
2. **Price it** with method D, coins carried over from both earlier islands. The economy test's
   per-island gates cover it, plus at least 80% finish the Orchard by the Glade's end.
3. The plant sheet, landing and swap work on the Glade (they should without changes: check).
4. Evidence, reviews (correctness, security, `/simplify`), docs.

## Risks

- **The hint model on mushroom boards.** The Orchard's shaped boards needed the hint model
  fixed to keep the 95% gate. Mushrooms change which tiles a step rules out, so expect the same.
  Fix the root cause; never lower the gate.
- **Time limits.** Chapter estimates must stay under 4:00 on the main path
  (`DIFFICULTY_CONFIG.limits`). The packs already pass, but check the played path's report.
- **Card height.** The c11 intro line and the mushroom words must fit the status card's reserved
  height at 320 px (the e2e ratchet).

## Checklist

- [x] Michael: the board mushroom and its counting glow picked (decision 1)
- [x] A1 Mushroom art on the board, three states, reduced motion
- [x] A2 The counting glow on c11 and in hint reasons
- [x] A3 Hints, status and conflict words for mushrooms
- [x] A4 c11 to c15 played; economy and hint-model gates hold
- [x] A5 The world flight Orchard → Glade; the chain moves on
- [x] A6 Evidence, reviews, docs
- [ ] B1 Hero options; Michael picks
- [ ] B2 The whole Glade mock (`art/glade/`)
- [ ] B3 Michael's pick recorded
- [ ] C1 The Glade built from the mock
- [ ] C2 The Glade priced; economy test covers three islands
- [ ] C3 Planting works on the Glade
- [ ] C4 Evidence, reviews, docs; release
