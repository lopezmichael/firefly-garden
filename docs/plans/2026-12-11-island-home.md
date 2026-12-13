# The island home: build plan

Replace today's home screen (the painted garden with Pip's caption) and the garden map (chapters
as stops on a dotted path) with the isometric island home: one floating island per area, joined
in a chain, which the player drags through. Then add planting on it, with the coins the building
economy prices.

- **Look and placement rules:** `docs/design/garden-worlds.md` (the world spec).
- **What pieces cost:** `docs/design/world-economy.md` and `docs/plans/2026-12-11-building-economy.md`.
- **Reference boards:** the design canvas (https://claude.ai/artifact/JYTEsJmpHaWKATru6UMvDG),
  page "Garden home". Rounds 5 and 6 are the look to match:
  - *Soft line · the Rose Bed* (the home at phone size);
  - *The tile kit · 28 pieces*, *A palette per world* and *Clusters · doors and pools*;
  - *Planting 1–3*, *The garden doubler* and *The Rose Bed catalog*.

  Round 3 has the chain, tablet and desktop frames, but in the older ink-line look.
- **Reference renderer:** the Python prototype that drew those boards (`geo2.py`, `gen5.py`,
  `gen6.py`, `whimsy.py`). Slice 0 adds it to the repo under `art/island/`, so the TypeScript port
  can be checked against it.

## Decisions this plan rests on

Decided by Michael (see the spec and the economy plan): the island home replaces the home screen
and the map. It is a chain of floating islands with free panning, flat colour with a soft themed
outline, a palette per world inside one dusk, fixed spots with a choice of looks, and no coin gate
on puzzles.

Assumed here (Michael can overrule any of these; each is cheap to change before its slice):

1. **Chapters show on the island as five chapter stones.** The spec says "the lamps light as
   chapters finish", but lamps are now a piece you buy. So chapter progress gets its own free
   fixture instead:
   - five small stones set along the path, one per chapter, each with the chapter's seal;
   - a stone lights when its chapter is finished;
   - the stone in play has the old map's gold dashed ring and a hovering firefly.

   The chapter-end flight, which today flies a firefly between map stops, flies between stones.
2. **Pip's line moves into the title card.** The board's card shows the island's name over one
   short line. The line is Pip's words from `homeWords` (`state/home.ts`), so the cases and the
   length limits the e2e test measures carry over. Pip stands at the cottage door and waves. Pip
   is redrawn in flat colour with a soft outline, in code like the other props. The ink-and-wash
   Pip in the old baked `cast.webp` would clash with the island and leave a generated file with
   no generator.
3. **The buttons:** settings top left; the coin chip top right, which opens planting from slice 3;
   Continue (label and sub-line) at the foot; the trowel beside it from slice 3; the journal
   behind a book button beside the trowel. That is the round 1 trio of Continue, Plant and Journal.
4. **Today only the Rose Bed is playable.** The chain shows the Rose Bed sharp, the Orchard as a
   blurred "planned" island, and one "???" islet. Other islands join as their content ships.
5. **Planting comes after the friends playtest unless Michael says otherwise.** Slices 1 and 2
   (the home and the chain) can ship before the playtest without any economy risk. **Answered
   (Michael, 2026-12-11): build slices 3 and 4 now, before the playtest.**
6. **The island is drawn with 2D canvas, not Pixi.** The board is a Pixi (WebGL) app. During the
   chapter-end move the board and the island are on screen together, and a second WebGL context
   is a real risk on slow portal phones. The island is one baked bitmap plus about 20 small
   moving sprites, and 2D canvas draws that cheaply. It also never loses a WebGL context.
7. **What Continue does in each case**, now that the home and the map are one screen:
   - **Waiting:** an untouched board was left waiting (the board's home button, mid-session).
     Pip says "Welcome back!" and Continue reads "Back to garden N"; it returns to the same
     board and clock. This is a new `HomeStart` case beside the launch-time `resume`.
   - **Unlock:** a chapter was finished and its flight hasn't been seen (after a reload, or after
     leaving its last garden by the home button). Arriving home plays the stone flight at once,
     as the map does today, and marks it seen. The words change to the next chapter's, and
     Continue opens its first garden.
   - **Finished:** every garden glows. Continue is disabled, reading "Every garden glows" over
     "More gardens on the way" (within `HOME_LIMITS`), and focus goes to Settings, as on today's map.
     *Changed 2026-12-13 (UI critique B4):* at rest, today's garden is the main button while there
     is one to play; once it is solved the button reads "A new garden tomorrow", disabled, and focus
     goes to Settings. Pip's greetings are gone too (B2): the card shows one news line, or none.
   - **First and next:** unchanged.
8. **One inert rule.** While the island home is open, everything under it is inert except the
   island screen itself, the chapter card, the journal and the sheets. This is today's map rule;
   the home's rule would wrongly make the chapter card inert. Closing the journal restores the
   inert state in one place.
9. **Fireflies show progress, world by world** (Michael, 2026-12-11). Each island keeps one
   firefly for every garden finished in its area, drifting over that island (and the old orbits
   over each lit stone). A new island starts dark and fills as its gardens glow. They are drawn as
   sprites over the bake, capped on screen for frame time, and hold still under reduced motion.
10. **Finishing a world flies its fireflies to the next** (Michael, 2026-12-11). When an area's
   last chapter is finished, its fireflies rise from the island and stream across the bridge to
   the next island. **They build the bridge as they cross** (Michael, 2026-12-11): until then it
   is only a dotted ghost line, and the flock lays it plank by plank, each plank glowing as it is
   set down, then its posts, ropes and lamps. The island sharpens from blurred to lit as they land. Then the camera settles there and Continue opens its first garden. This is the
   chapter-end flight at world scale and follows its rules: it plays once (saved like
   `mapSeen`), a reload never replays it, arriving home with it unseen plays it, a resize keeps
   its state, and reduced motion cuts to the end state. Until the Orchard is playable, finishing
   the Rose Bed keeps today's ending card. The flight is built and tested in slice 2 against a
   test-only second island, so it is ready when the Orchard's gardens are.
11. **Until planting ships, the island grows by chapter** (slices 1 and 2). An empty island
   would be a step back from today's painted home, but buying waits for slice 4. So every
   finished chapter plants its own spots (the catalog's `chapter`) with their first looks:
   `grownSpots` in `catalog.ts`. A first launch shows the cottage, its trees and bare terraces,
   and the garden fills in as chapters glow. Slice 4 replaces this with the player's own planting,
   and keeps what a player has already seen grow as planted, so nothing disappears.
12. **Deferred from the spec until a second island is playable:** pinch or ctrl-scroll zoom-out,
   the arrows and dots, and the map button showing the whole chain. With one sharp island and two
   distant ones, a drag covers the whole chain. They come with the Orchard's content.

## What the old home and map do (every row must carry over)

The behaviour inventory. Each row names where it goes and how it is checked.

| Today | Where | Goes to | Checked by |
| --- | --- | --- | --- |
| Every launch opens on the home screen, over everything; the screens behind it are inert | `app.ts` `showHome`, `homeBackground` | The island home opens on launch, with the same inert handling | e2e: launch shows `.ff-island`; the board behind is inert |
| The big button: back into the unfinished board; the chapter flight when one is waiting; every garden glowing; or the next garden | `leaveHome`, `homeStart` | Continue, same rules. "Waiting flight" plays on the island's stones instead of opening the map | e2e: the resume, unlock and next cases |
| Pip's words per case (first, resume, unlock, next, finished), within `HOME_LIMITS` | `state/home.ts` | The same function; the title card shows title and line; the button shows go and sub | unit: `home.test.ts`; e2e: one height at 320 and 360 px |
| The coin count, with an aria label | `home.ts` | The coin chip (and its badge when a spot can be afforded, slice 3) | e2e |
| Journal and settings from the home | `home.ts` | The book and gear buttons | e2e: journal opens over the home, which goes inert, and back |
| The scene stops drawing while hidden, and draws one still frame under reduced motion | `view/home/scene.ts` | The island scene does the same | e2e: `homeFrames` stays still under reduced motion |
| The scene loads late without blocking: the screen works over a plain background until it's ready, and a late scene from an old show is dropped | `startScene`, `generation` | n/a: the island bakes synchronously from pure shapes, so there is nothing to wait for | none needed |
| Layout: phone column; short and wide screens split into scene and panel | `homeFit` | Phone: island centred, card on top, buttons at the foot. Wide: chain left, a panel right with the card, the chapter list and the buttons (round 3) | `placeIsland` unit tests at the measured spaces; e2e fit at 320 × 568, 390 × 844, 640 × 360, 800 × 450, 844 × 390 and 1280 × 720 (card, buttons and every stone on screen, apart and tappable); screenshots |
| The map: the area card and its progress, chapters with done, now and dark states, and "a garden is waiting" on a chapter with a parked board | `ui/map.ts`, `showMap` | The title card shows "N of 50 glow". The stones show the chapter states. The chapter list (panel on wide screens, a sheet on phones) shows each chapter's count and the waiting note | e2e: the waiting note; the stone states |
| Leaving the board for the map (an untouched board waits; a touched one is parked as a quit) | `openMap` | Leaving the board goes to the island home with the same rules. The board's map button becomes a home button. An untouched board shows the "waiting" case (assumption 7) | e2e: peek and quit paths, Back to garden N mid-session |
| Chapter end, tap 1: the board shrinks into its stop while the map fades in, then the chapter card settles over the map; the map is inert | `finishChapter` | The board shrinks into the chapter's stone on the island; the card settles over the island | e2e: the chapter-end test, retargeted |
| Chapter end, tap 2: a firefly flies to the next stop, which lights, the view zooms in and the next garden opens; under reduced motion, cuts | `startNextChapter`, `playFlight`, `zoomInto` | The firefly flies stone to stone, the island zooms toward the next stone, and the garden opens | e2e: one flier, then the board |
| The flight plays once: `mapSeen` is saved, so a reload never replays it, and a reload on the card sends the player through the home to the flight | `mapProgress.ts`, `save.ts` | Unchanged; the save key keeps its name | e2e: the reload tests |
| The build's last chapter ends on the "Every garden is glowing" card, whose button shows the map | `finishChapter` | Its button shows the island home | e2e |
| The map's own coin chip follows the wallet | `setCoins` | The home's coin chip follows the wallet | unit |
| Fireflies circle every finished chapter's stop | `map.ts` orbits | Fireflies over every lit stone | screenshot |
| The complete card's "Garden map" button | `complete.ts` | Renamed "Garden"; it opens the island home (same peek and quit rules) | e2e |
| Analytics: `continue.choice` is `next` or `map`; core's `validateEvent` rejects other values | `logContinue`, `docs/references/analytics.md` | Keep `map`, documented as "to the garden home". No schema change | events unit test |
| Audio: `chapter` on the chapter card, `opens` on Start chapter N | `finishChapter`, `startNextChapter` | Unchanged, same moments | unit (audio cue calls) |
| Focus: Continue on show; `screen.focusMap()` after leaving; the journal returns focus to its button; Settings when finished | `home.ts`, `map.ts`, `app.ts` | The same targets on the island screen | e2e: focus checks |
| Taps on the home or map never wake the moon easter egg | `screen.ts` (skips `.ff-map`) | The filter skips `.ff-island` | e2e |
| `blocked()` treats an open home or map as blocking | `app.ts` | Checks the island screen | unit or e2e |
| A resize never replays the flight; the map scrolls the chapter in play into view before reading a stop | `map.ts` `flown`, `scrollToFocus` | The camera frames the stone before the board shrinks into it; a resize keeps the flight's state | e2e: resize during the chapter card |
| The chapters are always in the DOM as a list (`.ff-map-bed`, `data-waiting`) for screen readers and tests | `map.ts` | Each stone is a real button over the canvas with its state in `data-state` and an aria label. The chapter list is also in the DOM, shown as a panel on wide screens and a sheet on phones | e2e on the DOM, never on pixels |

## Architecture

```text
apps/game/src/state/island/        pure TypeScript, no DOM (the state ratchets apply): tested in apps/game/test
  types.ts         island layouts as data (grid, tiles, walls, props, spots, stones), resolveIsland
  rose-bed.ts      the Rose Bed's layout
  rules.ts         the placement rules (spec section 8) as checks over a layout
  catalog.ts       spots and prices (moved from scripts/economy-catalog.ts in slice 1)
  planted.ts       planted pieces: the type, and parsing a save's entry (untrusted)
apps/game/src/view/island/         drawing
  iso.ts           P(i, j, z), the prism with per-face heights, draw order
  draw.ts          tiles, walls (doors, windows, arches), the plinth, water, stairs
  props.ts         the kit's props as Canvas2D paths (port of geo2.py Props and whimsy.py)
  bake.ts          draws an island to an offscreen canvas once per size and state
  scene.ts         2D canvas: the baked islands, panned; fireflies, smoke, waterfall, Pip
                   drawn per frame with drawImage; drag and glide; stops when hidden or still
apps/game/src/ui/
  island.ts        the island home screen (replaces home.ts and map.ts)
```

- **Baked, not live.** Islands are drawn with Canvas2D at load and per size into offscreen
  bitmaps. Each frame only copies those and draws the moving sprites. A frame is drawn only
  while something moves or the player drags. No SVG filters. The planned
  island's blur is a canvas `filter` applied once while baking, never on screen.
- **Colours from tokens.**
  - Every palette value in the spec's section 6 becomes a token in `theme.css`, read by name
    through `view/tokens.ts` (as the board does).
  - The Rose Bed's tokens come first. Silhouette islands need only the plinth and line tokens.
- **Islands are data.** A unit test runs the placement rules over every island, the way
  `tests/levels.test.ts` runs over levels.
- **Draw order:** tiles sort by `i + j`, then `i`; a prop draws keyed `i + j + 1 + sub`.
- **Budget:** drawing at load costs only code. The old home's baked `scene.webp` and `cast.webp`
  (204 KB) go. Check: `npm run check:bundle`.
- **Never hang on the art.** The screen works over the plain dusk sky until the bake is ready,
  as the old home works over plain bands. `finishChapter` waits for the island at most a short
  time (about 300 ms) before reading a stone's position. Past that, it uses the stone button's
  DOM position, or cuts. Chapter end and Continue never depend on the bake succeeding.
- **Counts come from the catalog.** "N of 50" and the number of stones come from the catalog's
  chapters for the island's area. A test checks that the layout has one stone per chapter.
- **Input.** The island canvas sets `touch-action: none` and handles pointer drag itself. Arrow
  keys pan only while the island has focus, and the global `keydown` handler (`app.ts`) leaves
  them alone then. Tab still reaches every button.

## Slices

Each slice ends green: typecheck, tests, build, bundle, e2e. Each has evidence: screenshots beside
the matching board, at 360 px and one wide size, with a reduced-motion pass.

### Slice 0: groundwork

- [x] Add the prototype renderer under `art/island/` (reference only, not built), with a README
      on how it draws the boards.
- [x] The Rose Bed's palette tokens in `theme.css` and `view/tokens.ts`, with a theme test that
      every island token exists.
- [x] `state/island/types.ts` and `state/island/rose-bed.ts`: the round 6 layout (tiles, terraces,
      stairs, walls, props, spots, chapter stones).
- [x] `state/island/rules.ts`, the placement rules as pure checks, plus a test that runs them over the
      Rose Bed, and a mutation the test catches (a door onto air; a prop off its tile).

### Slice 1: the Rose Bed island as the home screen

- [x] `view/island/geo.ts` (projection, tiles, walls, plinth, stairs, pool, planters), `props.ts`,
      `island.ts` (draw order), `paint.ts` (shapes, `toSvg`): the Rose Bed matches the prototype on
      99.96% of pixels (`scripts/island-compare.ts`).
- [x] `bake.ts`: draws the island once per size into a canvas. Unit tests check the shapes are
      deterministic, use only theme tokens, and mark what moves (node has no canvas, so the pixels
      are checked by the comparison script and the e2e screenshots instead).
- [x] `scene.ts`: the baked island on a 2D canvas, with fireflies, cottage smoke, the waterfall
      dash and the new flat Pip waving at the door. One still frame under reduced motion; no frames
      while hidden.
- [x] `ui/island.ts`: the title card (island name, Pip's line), coins, settings, Continue (go and
      sub), book. Every row of the inventory that belongs to the home moves here.
- [x] The five chapter stones with their states (lit, current, dark), and the "N of 50 glow" count.
- [x] One drifting firefly per finished garden of the island's area (assumption 9), capped on
      screen; still under reduced motion. Unit test: the count follows the save.
- [x] The island grows by chapter until planting ships (assumption 11, `grownSpots`).
- [x] Remove `ui/home.ts`, `view/home/`, `art/home/`, `assets/home/`, and the `art:home` script
      and its mentions in `CLAUDE.md` and `ARCHITECTURE.md`. Slice 1 keeps the old map: Continue
      in the unlock and finished cases still opens it until slice 2.
- [x] e2e: the home tests run on the island unchanged (it keeps their hooks), including one height
      for every message and the still-scene check.
- [x] Evidence: screenshots beside *Soft line · the Rose Bed*.

### Slice 2: the chain replaces the map

Landed in two commits. **2a** (done): the island does the map's job (the ticked items, plus the
chapter-end moment without the camera, which needs panning). **2b**: the chain, panning and the
camera, the world flight, the wide layout with the chain.

- [x] The chain: the Rose Bed, the bridge to the Orchard (a dotted ghost line until the world
      flight builds it; it was to be a dark plank bridge, changed with assumption 10), the
      Orchard blurred (its layout as data, `state/island/orchard.ts`, baked once with blur), and
      one "???" islet behind a dotted ghost bridge (`state/island/chain.ts`, `view/island/chain.ts`).
- [x] Drag to pan (from open sky or a stone) with a glide on release; the banner names the
      nearest island; the camera opens on the current island. Keyboard: arrow keys pan, Home
      comes back, and Tab reaches every button.
- [x] The chapter list: a panel on wide screens and a sheet on phones, each chapter with its
      count and "a garden is waiting".
- [x] The chapter-end moment on the island (2a: the board shrinks into the stone, the card settles,
      the stone flight and zoom; 2b: the camera framing the stone, which `show` does by opening
      on the current island, where the fit keeps every stone on screen): the camera frames the stone, the board shrinks into
      it, the card settles, and Start chapter N flies a firefly to the next stone, zooms and opens
      the garden. Reduced motion: cuts. `mapSeen` keeps the once-only rule. Waits on the bake are
      capped (see Architecture).
- [x] The world flight (assumption 10): when an area's last chapter finishes, its fireflies stream
      across and build the bridge, it lights, and the next island sharpens as they land; the
      camera settles there. Cuts under reduced motion; a resize keeps its state. Driven in e2e
      through a test hook (`worldFlight`), since the Orchard has no gardens yet; the Rose Bed
      keeps the ending card until the Orchard ships.
- [ ] Wiring the world flight to the game when the Orchard's gardens ship: the app calls
      `playWorldFlight` after an area's last chapter, saved once like `mapSeen` so a reload never
      replays it and arriving home with it unseen plays it. Moved to the Orchard's content work.
- [x] Arriving home with an unseen flight plays it (assumption 7), and the finished case disables
      Continue and focuses Settings.
- [x] The "waiting" case in `HomeStart` and `homeWords` (assumption 7), with unit tests. Moved from
      slice 1: it needs the board's home button, which comes with the map's removal.
- [x] The board's map button and the complete card's "Garden map" button go to the island home
      (the peek and quit rules unchanged). `continue.choice` keeps the value `map`.
- [x] The moon-tap filter, `blocked()`, the one inert rule (assumption 8) and focus targets, with
      e2e checks for each.
- [x] Remove `ui/map.ts` and its CSS; retarget the map e2e tests (chapter end, reload on the
      card, waiting note, focus).
- [x] Wide layout: the chain on the left, the panel on the right (round 3): wide, the fit frames
      the island, its bridge and the next island's near half (`CHAIN_CONTENT`).
- [x] Evidence: screenshots of the chain, the world flight building the bridge, and the wide layout.
- Review notes (2b): the pan is kept in frame pixels, so a resize keeps the same island in view;
  a drag past the chain's end holds and turns back at once; stones take `touch-action: none` so a
  touch drag can start on one; turning motion off mid-flight cuts it to its end. The planned
  island's blur uses canvas `ctx.filter`; where that is missing (Safari before 18) the bake draws
  small and scales up instead, for a similar softness.

### Slice 3: the economy goes live

The building economy plan says its amounts are set by the simulated players before anything ships.
So the new pay and the simulator's targets land before any price is shown.

- [x] `state/island/catalog.ts` from `scripts/economy-catalog.ts` (moved early, in slice 1: the island grows by chapter); the model imports it from there.
- [x] The new amounts in `PLAYER_CONFIG.economy`: pay by tier, leaf, clean chapter, daily garden,
      welcome gift, replay, and the doubler's rate. They replace the flat 10 per garden (3a).
- [x] Extend the player simulator with building and add the targets to `tests/economy.test.ts`:
      the simulation moved from the planning script into `packages/core/src/building.ts` (habits in
      `PLAYER_CONFIG.building`); the test checks a first piece by the third garden, about half on
      time (40 to 65%), never on the main path alone, the restore pieces in reach, and no pile-up.
      The next-island share stays with the planning model until the Orchard is priced (3a).
- [x] The garden doubler on the complete card (*The garden doubler*), through the platform's
      rewarded ad, never twice in a row; it doubles base and leaf (3b). Offered on every fifth
      main-path garden solved for the first time, as the model counts it, only where rewarded ads
      exist: an outlined "Double it" pill under the coins (side by side in the wide band), Next
      still the main button and focused. Moving on is the "no thanks" (logged as `offer` declined).
      The card's buttons wait while the ad plays. No midgame break exists yet; when the portal
      adapter adds one at `logContinue`, it must skip the break after a garden that offered the
      doubler (`gardenOffered`). A chapter's tenth garden offers the garden doubler and then the
      chapter card's own: both optional, and the model counts both. The `offer` event logs all
      three optional videos (garden doubler, chapter doubler, hint video).
- [x] The no-hint leaf and the clean-chapter bonus on the complete and chapter cards. Leaves are
      saved (`leaves`, only solved gardens) and travel in garden codes (3a).
- [x] The daily garden, the welcome-back gift and replay coins, each with its own short spec first
      ([`2026-12-11-return-coins.md`](2026-12-11-return-coins.md): the gift, replays and the daily
      garden are built and reviewed). Replays were removed afterwards (Michael, 2026-12-11: no
      replays at all); the Rose Bed was repriced to D's new 1,450.
- [x] Security review (the doubler calls the rewarded-ad path; new saved fields for the daily
      garden and gifts): done 2026-12-11, findings fixed (return-coins plan, checklist).

### Slice 4: planting

- [x] `state/island/planted.ts`: the save's planted pieces (`spot → look`), parsed as untrusted against
      the island's spots, the catalog and each spot's looks (only looks the island draws); a spot
      built on another needs it planted. Unknown entries are dropped with a problem noted. Unit tests
      for good, unknown, stranded and wrong-type input. A spot's chapter gates *buying* it (spot
      chapter k opens once chapters 1 to k − 1 glow, the economy model's `chapterStartAt`), never
      *keeping* it: a planting was paid for, and a later change to a chapter's gardens must not take
      it back (review finding). **Changed from the plan: no new save
      version.** A version bump would start every older save fresh; instead an absent `planted`
      reads as null and the game seeds it with what had grown by chapter (assumption 11). Garden
      codes carry planted pieces through the same parser.
- [x] Buying: `Wallet.spend` (`coins.why: 'build'`) refuses anything it can't cover or that isn't a
      positive whole price, so the balance never goes negative; a spot is bought once (the sheet's
      answer is checked again against the spots open after it closes; nothing in the game can change
      them while the modal sheet is open, so that check is defensive and has no test). Free swaps
      between a spot's looks. Focus returns to the spot (or the chip's sprout, else Continue), and a
      coin change while the island is open (the welcome gift, the chapter doubler) refreshes which
      spots glow.
- [x] The island draws what is planted. Empty spots stay grass under a dashed sprout ring, gold and
      pulsing when the coins cover them. The coin chip's sprout badge shows when any open spot is
      affordable and opens the cheapest. Spots whose looks draw nothing are not offered. The cottage pots
      (herbs, sunflowers) and the bridge landing (planks, stone) were drawn afterwards, so every
      Rose Bed spot is offered in its chapter. The bridge spot became the landing where the bridge
      starts (Michael, 2026-12-11): the fireflies still build the bridge itself (assumption 10).
- [x] The spot sheet (*Planting 2*): the looks that fit, each drawn alone on its card
      (`view/island/thumb.ts`), one price, balance and what is left after (or how many more to go),
      "Plant for N" and "Not now"; reopening a planted spot offers free swaps. Looks have names, not
      the board's one-line descriptions (none are written yet).
- [x] The landing (*Planting 3*): the island is baked without the new pieces, which drop in over it
      (`pcland`: 0.9 s, a bounce) with six pollen motes, then the island is baked with them. A pan, a
      resize or motion turned off lands it at once; reduced motion lands it still.
- [x] Analytics: the `build` event and `coins.why: 'build'`, in core's schema and
      `docs/references/analytics.md` (`offer` shipped with the doublers).
- [x] `/security-review` (saved progress is touched): no findings; the two reviewers' findings are fixed.
- [x] Evidence: the three planting screenshots beside the boards.

- [ ] Price the other seven islands with `docs/design/world-economy.md` as their content ships.

## Risks

- **Port fidelity.** The prototype is SVG with strokes; the port is 2D canvas. Match line joins,
  stroke opacity and the soft outline's colour. Check screenshots against the boards at 2×.
- **Performance on slow portal phones.** Bake once per size; keep the moving sprites few (about
  20 fireflies); stop the ticker when hidden. Measure frame time on the e2e build with CPU
  throttling.
- **Memory during chapter end.** The board (WebGL) and the island (2D canvas) share the screen for
  about a second. Keep the island's bake at the screen's device pixel ratio capped at 2, and free
  the bake when the home closes, as the old home freed its scene.
- **The chapter-end choreography** is the most tested flow today. Keep its function boundaries
  (`finishChapter`, `startNextChapter`, `leaveMap`) and swap only what they animate.
- **Text sizes.** The title card replaces Pip's bubble. Measure the longest lines against the
  card at 320 px before removing the old screen.

## Open questions for Michael

1. Are the chapter stones right (assumption 1), or should chapters show another way?
2. Should planting ship in the friends playtest, or after it (assumption 5)?
