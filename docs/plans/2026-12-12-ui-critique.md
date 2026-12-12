# UI critique: fixes from the screen map

Every finding and suggestion from the screen-map review, turned into slices. The source is the UI
review board (claude.ai whiteboard "Firefly Garden screen map", made from `npm run screens`): its
screenshots, Claude's critique to their right, and Michael's answers and decisions there.

Read first: `docs/design/assets.md` (the look), `docs/design/garden-worlds.md` (the island home),
`docs/design/world-economy.md` and `docs/plans/2026-12-11-building-economy.md` (coins), and
`docs/plans/2026-12-12-board-colours.md` (the board's colours, already done).

## Decisions (Michael, 2026-12-12)

| # | Decision |
| --- | --- |
| 1 | **A wrong firefly shows nothing until the end.** Players work out where fireflies belong. Only a real rule break (fireflies seeing each other, a clue over its count) warns, as today |
| 2 | **Garden titles go by chapter and place; the running number stays**, smaller and stylized |
| 3 | **The game's name appears on the first screen** |
| 4 | **First-launch intro:** the Rose Bed in full bloom under the game's title fades to the bare, dark island as Pip says "The garden's gone dark. Shall we light it?" It runs 4 to 6 s, on first launch only. A tap skips it, and under reduced motion it is one crossfade |
| 5 | **The 60 starting coins come after garden 1.** Pip hands them over once the first garden glows, and only then do the plant spots light. The path (30) is still affordable at once |
| 6 | **The coin double moves.** It comes off the island-finished card and stays on ordinary chapter cards. It is added to the plant sheet when you're short, to the welcome-back gift and to today's garden when it's done. The economy model must count the new sources before they ship |
| 7 | **Yes to the critique's fixes**, as listed in the slices below |

## Corrections after reading the code

Three of the critique's points look different once the code is read:

- **"Restore" on the plant sheet is not a button.** It is the spot's band label (Restore, Grow or
  Wonder, `plantSheet.ts` `BANDS`). The problem is that nothing explains it. Slice A2 adds the
  explanation; the label stays.
- **The Glade's mushroom glow was Michael's own pick.** The spore drifts won round 4 of the board
  mushroom (`2026-12-12-mushroom-glade.md`, decision 1). The critique called them sparkle particles
  that break the flat style. Ask before changing them (question 1).
- **The home showing the Orchard while Glade gardens play** is already covered by the Glade plan
  (A5 world flight, B and C the island). Nothing to do here.

The hint and "New:" titles are red because the status card's `glow` tone uses `--ff-seal-ink`
(`game.css`, `.ff-status[data-tone='glow']`). Real rule breaks use the `warn` tone. Slice C2 is
about colour only.

## Questions to ask Michael

A recommendation for each. Record the answer here before the slice that needs it.

1. **The Glade's spore drifts (E9).** Keep them as picked, or thin the loose specks so the plume
   reads flatter? Recommended: keep them, and thin the specks only if a side-by-side with the
   island still jars.
2. **The selected state of settings' segmented controls (E1).** Plum fill with paper text, or a
   gold pill with ink text? Recommended: mock both on the settings sheet and pick.
3. **How the running number looks (C1).** Recommended: three takes on the play screen at 360 px:
   a small "No. 155" under the title, a seal-style tag beside it, and a number in the top bar. All
   keep the status card's height.
4. **The game's wordmark (D1, B8).** The intro and the home need a title treatment. Recommended:
   three wordmark takes in `art/wordmark/` (Young Serif set by hand, a firefly as a dot, the
   paper-and-ink seal), on the full-bloom island.
5. **How much each new double pays (D3).** Recommended: let the model decide. The plant sheet's
   video pays a fixed amount (start at 30, one Medium garden's pay three times over). The welcome
   gift and the daily double their own amounts. Then re-run the price search and keep the targets
   in `tests/economy.test.ts`.
6. **The board on an island slab (E4).** This is the biggest change to the look. Recommended: mock
   it as round 3 of `art/board-look/` before any code. It keeps the lit paper tile, which rounds 1
   and 2 showed must stay.
7. **When Play log leaves Settings (A3).** It is tester tooling. Recommended: keep it while
   friends test; behind a build flag, it is off for the portal release.

## Slices

Order: A (bugs and words, no design needed), then B and C (the home and the garden), then D
(coins and the intro, which touch the economy and ads), then E (the look, which needs mocks
first). Each slice is checked off when it lands with its evidence. The rules from CLAUDE.md still
hold for every slice:

- The status card and complete card keep their height (the e2e checks at 320 and 360 px).
- Every animation has a reduced-motion path.
- Colours and fonts come from tokens only.
- Reviews run before each commit.

### A. Bugs and words

- [ ] **A1 Settings: Done gets a solid footer.** Today Done is the last child of the scrolling
  `.ff-sheet` (`sheets.ts:302`), so text scrolls under it and shows past it (screens 02, 03, 20).
  Put Done in a footer that doesn't scroll, on paper, with the body scrolling above it. Same for
  any sheet taller than the screen.
  - e2e: at 390 × 844 and 320 × 568, Done's box overlaps no text, and the last line of the play
    log scrolls fully into view above it.
- [ ] **A2 Player-facing words.**
  - Island banner and dot labels (`island.ts:897`, `:1275`): "Planned" becomes "Finish the Rose
    Bed to cross" (named from the island before it), and "Not yet designed" becomes "More to come".
  - "this build" becomes "so far" (`app.ts:954`, `complete.ts:127`, `status.ts:199`).
  - Garden code, before a garden grows (`sheets.ts:408`): the disabled "Grow a garden first"
    becomes a line, "Your code appears once a garden glows", with no dead button.
  - Reduce motion's "Device" becomes "Match my device".
  - The plant sheet's band label gets one line under the title: "Restore: mends the island" /
    "Grow: makes it yours" / "Wonder: something to save for".
  - Arriving on a new island after the world flight, the home card stops saying "Welcome back!"
    (`home.ts`). The new line: "A new island! The Orchard's gardens are waiting."
  - Today's garden is titled "Today's garden", not its area's name (screen 29).
  - Today's garden's complete card stops saying it twice. Title: "Today's garden is glowing!";
    sub: the time.
- [ ] **A3 Play log behind a build flag.** On in the friends build, off in the portal release
  (question 7). The settings sheet loses a section in release.
- [ ] **A4 Labels that wrap.**
  - "Finish the chapter" wraps in the complete card's button (screen 22). Shorten it to "Finish
    chapter", or give the button the row's width when it is the only forward action.
  - "Hint · 2 free" wraps on phones. Put the free count in a badge on the button's corner.
  - Check both at 320 px.

### B. The home screen

- [ ] **B1 The top card follows the camera.**
  - When the island nearest the centre isn't the current one, the card shrinks to a pill with the
    place and its glow count.
  - In map view the card hides, as the stones and spots already do.
  - It comes back when the camera returns home.
  - e2e: pan to the Orchard and the card is collapsed; Home brings it back.
- [ ] **B2 The greeting once per visit.**
  - The full card (place, Pip's greeting, line, glow, Chapters) shows as the home opens.
  - After the first pan or any opened sheet, it collapses to place, glow and Chapters for the rest
    of the visit.
- [ ] **B3 Plant spots stop swamping the island.**
  - One spot glows: the cheapest affordable one, restore spots first.
  - The others hide until the player taps a Plant button by the coins (the sprout badge becomes
    that button). Then every open spot shows, and a tap anywhere else hides them again.
  - All spots hide during a world flight (screen 32).
  - The rings themselves are replaced in E6.
  - e2e: with 215 coins, at most one spot glows by default.
- [ ] **B4 The rest state.** When every garden glows, Today's garden becomes the main button, and
  the old main button goes (`home.ts:59`, `island.ts` disabled Continue).
- [ ] **B5 The welcome gift waits.**
  - "+10 from the fireflies" stays until the first tap or 8 s, not 4.2 s (`game.css`
    `.ff-home-gift`).
  - The coins count up while it shows. Under reduced motion it is shown, then removed on the first
    tap.
- [ ] **B6 The dot nav says what it is.** The current island's name sits under its dot. Long-press
  or hover on any dot shows its name (the aria labels exist already).
- [ ] **B7 Chapter stones you can see.**
  - Mock first, on the island board in `art/island/`: stones bigger, numbered and lit as chapters
    finish.
  - During the stone-to-stone flight the camera eases toward the flier.
  - Screen 24's moment must read at 360 px.
- [ ] **B8 The game's name on the home.** The wordmark (question 4) sits above the card on first
  launch and in the intro. On later visits it is small, in the card's head, or absent; Michael
  picks with the mock.
- [ ] **B9 The chapter list replaces the card.** It doesn't stack under it (screen 12); Escape or
  Chapters again brings the card back.
- [ ] **B10 Cards hide the home card.** While the chapter, island or ending card is up, the home's
  top card hides (screens 23, 31, 36). It comes back when the card goes.

### C. The garden screen

- [ ] **C1 One number per garden.**
  - The title becomes chapter and place ("Chapter 2 · Garden 3"), with the running number small
    and stylized (question 3) (`status.ts:228`).
  - The top bar keeps the difficulty and the dots but drops "1 of 10", which the title now says.
  - The journal's 1 to 10 already match.
  - Status card height check at 320 and 360 px; the spoken label updates too.
- [ ] **C2 Red only for real mistakes.**
  - The `glow` tone (hints, tips, "New:" lines) takes ink for the title, with a gold mark beside it
    for news.
  - `warn` keeps red.
  - Contrast ratchet in `tests/contrast.test.ts`.
- [ ] **C3 A jar that counts for you.**
  - Up to 10 fireflies: the circles, as today.
  - Above 10: one row, a filling jar and "20 of 23 left" (`screen.ts` slots).
  - Status card height check.
- [ ] **C4 The complete card says less.**
  - Drop "Chapter 1, garden 5 of 10" (the top bar says it); keep the time.
  - The first time a leaf is earned, a line under the coins: "Leaf: solved with no hints".
  - Complete card height check.
- [ ] **C5 Laptop layout.**
  - The wide band keeps the phone's button order: Undo, Reset, Hint.
  - The side panel's gear goes beside the coins, and the moon clears the progress dashes
    (screen 39).
  - The wide home brings the card and the main button together on one side (screen 38).
- [ ] **C6 Dark tiles stand off the night.** Raise the dark tile's contrast against the play
  screen's sky in every world's tint (`BOARD_TINT_TOKENS`), checked by the contrast ratchet. It
  may fold into E4.
- [ ] **C7 Big gardens on phones (investigate).**
  - A 10 × 10 garden at 390 px puts clue numbers near 10 px (screen 17).
  - Measure the smallest clue number across the launch pack at 320 and 390 px.
  - If it is under about 13 px, propose a floor (bigger digits on the bush, or less margin around
    the board) and ask.
- [ ] **C8 Blank bushes taught?**
  - Bushes with no number first show in chapter 2's opening garden (screen 25) without a line about
    them.
  - Check the pack for where they first appear; if no line teaches them, add one to that garden's
    opening (`teach.ts`) and measure it against the card.

### D. First launch, starting coins and the coin double

- [ ] **D1 The intro.**
  - **Art:** the Rose Bed with every spot planted in its first look, drawn by the island renderer
    from a full `planted` map, plus the wordmark.
  - **Sequence:** the full-bloom island with the title (about 2 s) fades over about 1.5 s to the
    bare island, then the home card arrives with Pip's line.
  - **Rules:** first launch only (a saved flag). A tap skips to the end. Reduced motion is a single
    crossfade. Nothing plays when a save already exists.
  - **Portal timing:** the intro shows before `gameplayStart`, and the button is reachable within
    6 s.
  - **Evidence:** a clip, the reduced-motion path, and e2e: the first launch shows the title, a tap
    skips, a reload doesn't replay.
- [ ] **D2 Starting coins after garden 1.**
  - The wallet credits `startingCoins` with why `start` on the first garden's solve, not on the
    first open (`wallet.ts:36`). The complete card shows it as Pip's gift.
  - Plant spots and the sprout button stay hidden until then.
  - **Old saves:** a save that already holds its start coins never gets them again (the `start`
    event is in its log, or a saved flag).
  - **The model:** `building.ts` moves day 0's start earning to after garden 1. The target "a
    first piece by the third garden" must still hold.
  - Update the e2e tests that expect `startingCoins` at launch.
- [ ] **D3 The double moves and spreads.**
  - **Off the island card:** the chapter card hides its double when it ends an island (Build the
    bridge) and at the build's end (`chapter.ts`).
  - **Plant sheet when short:** under a spot's price, "You need 15 more. Watch a video for +30",
    shown only when an ad can load.
  - **Welcome gift:** "+10 from the fireflies · Watch to double" beside the gift.
  - **Today's garden:** the complete card's doubler, as on every fifth main-path garden.
  - **Logging:** new `OFFER_KINDS` and `COIN_WHYS` in `packages/core/src/events.ts`
    (`plant-video`, `welcome-doubler`, `daily-doubler`), validated, with `events.test.ts`.
  - **Ad rules:** never in the same break as a midgame ad; offered only when an ad can load;
    "No thanks" the same size.
  - **The model:** add each source to `players.ts` and `building.ts` with the profiles' `adTake`,
    re-run the price search (`world-economy.md`, method D), and keep every target in
    `tests/economy.test.ts` (prices may move; record them).
  - **Reviews:** `/security-review` (ads, storage).

### E. The look: islands, board, cards and sheets

Mock before code. Each mock goes in `art/` and Michael picks, as with the board colours.

- [ ] **E1 No black on screen.**
  - Chrome outlines and selected segments move from `--ff-sumi` to a plum chrome line (a new
    token, a deep shade like the island's `outline`), with paper text on plum where selected
    (question 2).
  - The board's own ink is already tinted per world and stays.
  - Contrast ratchet for every new pair.
- [ ] **E2 Grain only on big cards.** The status, complete, chapter and plant cards and the sheets
  keep the paper grain. Pills and buttons go flat paper.
- [ ] **E3 Tiles lit from the upper left.** Each board tile gets a thin lit edge on its left and a
  shaded one on its right, like the island blocks, baked per size in `view/art/`. Mock in
  `art/board-look/` round 3 alongside E4.
- [ ] **E4 The board on an island slab (question 6).** The board sits on a stepped slab in the
  world's stone colours, under the island's sky with its stars, instead of the separate hills and
  motes. On tall phones a blurred island can show behind it. The lit paper tile stays.
- [ ] **E5 One red.** The primary button's red matches the mushroom cottage's cap (one token for
  both); no red text apart from `warn`.
- [ ] **E6 Plant spots drawn as part of the island.** Small stakes or seed markers in the island's
  style replace the dashed gold rings, and one glows (B3). Mock on the island board; check them in
  clusters, as the placement rules ask.
- [ ] **E7 One primary colour.** The plant sheet's Plant button becomes the primary red, not green
  (`game.css:361`).
- [ ] **E8 One way to close.** Bottom sheets close with Not now or Done at the bottom; full pages
  (the journal) with ✕. Write it into `docs/design/assets.md` and make the sheets match.
- [ ] **E9 The Glade's spore drifts.** Only if Michael asks (question 1).

### F. Evidence and the board

- [ ] **F1 The capture covers the new screens.** Add a `shot()` for each new screen and re-run
  `npm run screens`:
  - the intro, its first frame and its last;
  - the plant sheet when short;
  - the welcome gift with its double;
  - the daily's doubler;
  - the collapsed home card;
  - the Plant button showing every spot;
  - the new garden title.
- [ ] **F2 The board refreshed.** Swap each changed screenshot in place, keeping Michael's
  feedback. Move each verdict in the critique table as its fix lands.
- [ ] **F3 Living docs.** Update CHANGELOG, ARCHITECTURE and ROADMAP as slices land, and
  `assets.md` and `garden-worlds.md` for E.
