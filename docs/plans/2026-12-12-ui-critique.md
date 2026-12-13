# UI critique: fixes from the screen map

Every finding and suggestion from the screen-map review, turned into slices. The source is the UI
review board (claude.ai whiteboard "Firefly Garden screen map", made from `npm run screens`): its
screenshots, Claude's critique to their right, and Michael's answers and decisions there.

Read first: `docs/design/assets.md` (the look), `docs/design/garden-worlds.md` (the island home),
`docs/design/world-economy.md` and `docs/plans/2026-12-11-building-economy.md` (coins),
`docs/plans/2026-12-11-return-coins.md` (the welcome gift and today's garden), and
`docs/plans/2026-12-12-board-colours.md` (the board's colours, already done).

The plan was reviewed against the code and the design docs on 2026-12-12 (two independent
reviews); their confirmed findings are folded in below.

## Decisions (Michael, 2026-12-12)

| # | Decision |
| --- | --- |
| 1 | **A wrong firefly shows nothing until the end.** Players work out where fireflies belong. Only a real rule break (fireflies seeing each other, a clue over its count) warns, as today. No change: this is already true, and a hint still removes a wrong firefly (`2026-11-28-hints-coins-journal.md`) |
| 2 | **Garden titles go by chapter and place; the running number stays**, smaller and stylized |
| 3 | **The game's name appears on the first screen** |
| 4 | **First-launch intro:** the Rose Bed in full bloom under the game's title fades to the bare, dark island as Pip says "The garden's gone dark. Shall we light it?" It runs 4 to 6 s, on first launch only. A tap skips it, and under reduced motion it is one crossfade. Replaces the home-screen plan's "about 3 s" intro line |
| 5 | **The 60 starting coins come after garden 1.** Pip hands them over once the first garden glows, and only then do the plant spots light. The path (30) is still affordable at once |
| 6 | **The coin double moves.** It comes off the island-finished card and stays on ordinary chapter cards. It is added to the plant sheet when you're short, to the welcome-back gift and to today's garden when it's done. The economy model must count the new sources before they ship |
| 7 | **Yes to the critique's fixes**, as listed in slices A to D and E1, E2, E6 to E8. E3, E4 and E5 waited on mocks: E4 is dropped, E3 is a maybe, E5 is picked (2026-12-13) |

### Earlier decisions these change

Each is updated in its own doc when the slice lands (F3).

| Earlier rule | Where | Changed by |
| --- | --- | --- |
| "a player can plant on their first visit"; the checklist line "The first spot costs less than a new player has on reaching the island" | `world-economy.md` §4, §9 | D2 |
| First-purchase target counts "the 60 starting coins plus two solves" | `2026-12-11-building-economy.md` target 1 | D2 |
| The welcome gift skips day one because "a new player already gets the starting coins" | `2026-12-11-return-coins.md` §1 | D2 (the reason changes; the rule can stay) |
| Chapter doubler and garden doubler "Both stay, even when a chapter's last garden offers both" | `2026-12-11-building-economy.md` decision 5 | D3 (island-ending cards lose theirs) |
| "A daily never earns a leaf, the doubler or a chapter bonus" | `2026-12-11-return-coins.md` §3 | D3 |
| The welcome gift has "no claim button" | `2026-12-11-return-coins.md` §1 | D3 |
| The gift "under reduced motion simply stays until the island next opens" | `2026-12-11-return-coins.md` §1 | B5 |
| "The only boost is the optional garden doubler ad"; the doubler shows on about one garden in five | `world-economy.md` §1, §7 | D3 |
| "Unaffordable spots stay plain grass… a glow always means you can do this now", every affordable spot glows | `world-economy.md` §7 | B3 |
| "Finished": Continue stays, disabled, "Every garden glows / More gardens on the way" | `2026-12-11-island-home.md` decision 7 | B4 |
| Intro "about 3 s, a tap skips it" | `2026-11-28-home-screen.md` Order | D1 |
| The board keeps ink and wash and does not sit on an island (round 1 set aside) | `garden-worlds.md` decision log 2026-12-12; `2026-12-12-board-colours.md` | Nothing: E4 was dropped (2026-12-13) |

## Corrections after reading the code

- **"Restore" on the plant sheet is not a button.** It is the spot's band label (Restore, Grow or
  Wonder, `plantSheet.ts` `BANDS`). The problem is that nothing explains it. Slice A2 adds the
  explanation; the label stays.
- **The Glade's mushroom glow was Michael's own pick.** The spore drifts won round 4 of the board
  mushroom (`2026-12-12-mushroom-glade.md`, decision 1). The critique called them sparkle particles
  that break the flat style. Ask before changing them (question 1).
- **The home showing the Orchard while Glade gardens play** is already covered by the Glade plan
  (A5 world flight, B and C the island). Nothing to do here.
- **The red titles are the `glow` tone,** which colours the title with `--ff-seal-ink`
  (`game.css`, `.ff-status[data-tone='glow']`). It covers hints, chapter intros ("New:"), and the
  tips `locked`, `tip-hold` and `tip-cross`. Real rule breaks use `warn` (`--ff-rose-spiral`).
  Slice C2 is about colour only.
- **Settings' Done is already sticky** (`game.css` `.ff-sheet .ff-sheet-done`). Text shows past it
  because the sheet's bottom padding lies under it and only a 12 px shadow covers what's above.
- **The jar already counts in words** ("N of M fireflies left", `screen.ts`) and its lantern already
  fills. C3 only drops the slots above 10.
- **Blank bushes first appear in chapter 1, garden 7** (`c1-teach-2`), not chapter 2.

## Questions to ask Michael

A recommendation for each. Michael said yes to every recommendation below (2026-12-12), including
the mocks; the mocks pick between takes in Q2, Q3, Q4, Q6 and Q8. A slice marked "blocked on Qn"
waits only for its mock's pick where one is named.

**The mocks** are in `art/ui-critique/` (`node art/ui-critique/shoot.mjs`) and on the board under
"Mocks to pick from, 12 Dec". What they showed:

- **Q3:** "Chapter 2 · Garden 3" at the title's 32 px wraps at 360 px. Every take keeps "Garden 3" as
  the title and puts the chapter on a small line under it, which pushes the board down about 14 px;
  C1 must keep the board where it is (the title area's height is reserved).
- **Q8:** paper on `--ff-seal` is 4.8:1. The cap takes are today's `#e2777f`, `#d65a58` (toward the
  seal, recommended) and `#b8432c` (the seal itself).

**Michael's picks (2026-12-13):**

| Q | Pick |
| --- | --- |
| 2 | **B, the gold pill:** the selected segment is a gold pill with plum text inside a plum-lined track |
| 3 | **A, under the title:** "Garden 3" stays the title; "CHAPTER 2 · NO. 13" in small capitals under it |
| 4 | **A, set by hand:** "FIREFLY" small above a big "Garden". Michael added: "Hello, I'm Pip!" needs rethinking, since Pip doesn't appear, and the card is boring. That is Q10 |
| 6 | **No slab** (E4 is dropped). Lukewarm on all of them; "maybe A", the tiles lit from the upper left (E3) |
| 8 | **The cap toward the seal** (`#d65a58`, shade `#b2424a`), and **E7** (Plant in seal red). Michael added: the plant sheet's look pictures are cropped at the bottom (A5) |

10. **The home card, with Pip on show (B0, B2, D1)** (new, from Michael's Q4 note). Today's Pip is
    a tiny flat firefly by the cottage door (`paintPip`, `view/island/scene.ts`), far from the card
    that speaks for Pip, and the card is three centred lines. Michael pointed back to **the original
    Pip**, designed for the painted home of 28 Nov (commit 61df30d, `art/home/pip.js`, removed when
    the island home replaced it): an ink head with curled antennae, pink petal wings, a wildflower
    garland, a paper-lantern belly with a red tassel, and five expressions. The Q10 mocks use that
    Pip (`art/ui-critique/pip/`, the painter copied unchanged):
    - A: the card as Pip's speech bubble, its tail on Pip hovering at the cottage door;
    - B: Pip's portrait in the card, the glow count as a row of fireflies;
    - C: Pip up close beside the button on first launch, A or B on later visits.

    Recommended: B for every visit, with C's close-up as the intro's last beat. The painted Pip sits
    on paper cards (ink and wash, like the board); the Pip that flies on the island is redrawn after
    the original in the island's flat style. Like the old home, the painted Pip is baked offline
    into sprites, never painted at launch.

    **Michael (2026-12-13):** C, Pip up close, as the intro's last beat. He asks whether Pip should
    speak at all, or introduce themselves.
11. **Does Pip speak? (B0, B2, A2, D1)** Recommended: no dialogue and no introduction. Pip shows,
    not tells:
    - **The intro** ends on C's close-up without a bubble: Pip looks back at the dark island, dims,
      turns to the player, and "Light the first garden" glows. The button is the only words.
    - **Later visits:** Pip on the island (the flat redraw) reacts instead of talking: waves on
      arrival, grins when a chapter glows. The card keeps the place, the glow count and Chapters.
    - **News** ("A new island!", "Every garden glows") is a short plain line on the card, not Pip.
    - Pip's name needn't appear on the home; the journal can carry it.

    If Michael agrees: `home.ts` loses its greeting titles (its lines become the card's news line or
    go), B0's Full state is the place, news line, glow count and Chapters, B2 has no greeting to
    collapse, and A2's arrival line is news.

    **Michael (2026-12-13): agreed, no language at all; Pip uses emotes.** Pip never speaks and is
    never introduced in words. Pip shows feelings through faces (the original's smile, happy,
    wonder, wink and sleepy) and movement, plus a small emote bubble holding a symbol, never text
    (a heart after a chapter, a "!" on arrival, a firefly when today's garden waits). Words on the
    home are plain game text: the place, one news line, the glow count, Chapters and the button.
    This changes B0, B2, D1 and new slice B11 below.

1. **The Glade's spore drifts (E9).** Keep them as picked, or thin the loose specks so the plume
   reads flatter? Recommended: keep them, and thin the specks only if a side-by-side with the
   island still jars.
2. **The selected state of settings' segmented controls (E1).** Plum fill with paper text, or a
   gold pill with ink text? Recommended: mock both on the settings sheet and pick.
3. **How the running number looks (C1).** Recommended: three takes on the play screen at 360 px:
   a small "No. 155" under the title, a seal-style tag beside it, and a number in the top bar. All
   keep the title on one line.
4. **The game's wordmark (D1, B8).** Recommended: three wordmark takes in `art/wordmark/` (Young
   Serif set by hand, a firefly as a dot, the paper-and-ink seal), on the full-bloom island.
5. **How much each new double pays, and how often (D3).** Recommended:
   - The plant sheet's video: +30, at most once a day, offered only when the shortfall is 30 or
     less, so one video always makes the spot affordable.
   - The welcome double: doubles the gift (+10), once per gift.
   - Today's garden: doubles its 25, at most every other day, and never right after a garden
     doubler.
   - Then re-run the price search and keep the targets in `tests/economy.test.ts`.
6. **The board on an island slab (E3, E4).** This reopens the 12 Dec pick that the board keeps ink
   and wash and does not sit on an island. Recommended: mock it as round 3 of `art/board-look/`,
   keeping the lit paper tile, and change nothing unless round 3 wins.
7. **When Play log leaves Settings (A3).** It is tester tooling. Recommended: keep it while
   friends test; behind a build flag, off for the portal release.
8. **Which red wins (E5).** Paper text on the cap's pink is 2.6:1, below the 4.5:1 rule; turning
   the cap seal red changes the island palette and the hint halo. Recommended: keep `--ff-seal` for
   the button, deepen the cap slightly toward it, and leave Expert's red difficulty word as it is.
9. **Ad prompts a day (D3).** With the garden, chapter, plant, welcome and daily offers, a
   returning player could see several optional videos a day; the project plan says "monetize
   lightly". Recommended: at most one new-style offer (plant, welcome, daily) shown per visit.

## Slices

Order: A (bugs and words, no design needed), then B and C (the home and the garden), then D
(coins and the intro, which touch the economy and ads), then E (the look, which needs mocks
first). D3 lands before the Glade is priced (`2026-12-12-mushroom-glade.md` slice C), so the Glade
is priced once, on the new economy. Each slice is checked off when it lands with its evidence. The
rules from CLAUDE.md still hold for every slice:

- The status card and complete card keep their height (the e2e checks at 320 and 360 px); the
  title keeps one line, since a resize cancels a firefly in flight.
- Every animation has a reduced-motion path (`motion-css.test.ts`).
- Colours and fonts come from tokens only; every new colour pair goes in the contrast ratchet.
- Every new control has a spoken name, works from the keyboard, and needs no hover.
- Reviews run before each commit.

### A. Bugs and words

- [x] **A1 Settings: Done gets a solid footer.** Done is already sticky, but the sheet's bottom
  padding (`max(26px, safe-area)`) lies under it, so text shows past it (screens 02, 03, 20). Put
  Done in a footer that doesn't scroll, on opaque paper, with the body scrolling above it; drop the
  old sticky rule and its shadow. Same for any sheet taller than the screen.
  - e2e: at 390 × 844 and 320 × 568, Done's box overlaps no text, and the last line of the play
    log scrolls fully into view above it.
  - **Landed (2026-12-13)** in the `Sheet` base (`compose(body, foot)`): Settings, the plant sheet and
    the hint sheet all scroll their body above their buttons; only Settings draws the dashed rule.
- [x] **A2 Player-facing words.**
  - Island banner and dot labels (`island.ts:897`, `:1275`): "Planned" becomes "Finish the Rose
    Bed to cross" (named from the island before it), and "Not yet designed" becomes "More to come".
    Tests: `smoke.spec.ts` 1733, 1749, 1783, 1788, 1824.
  - "this build" becomes "so far" (`app.ts:954`, `complete.ts:127`, `status.ts:199`).
  - Garden code, before a garden grows (`sheets.ts:408`): the disabled "Grow a garden first"
    becomes a line, "Your code appears once a garden glows", with no dead button.
  - Reduce motion's "Device" becomes "Match my device" only if it fits one of three equal segments
    at 320 px (about 90 px each); otherwise "System".
  - The plant sheet's band label gets one line under the title: "Restore: mends the island" /
    "Grow: makes it yours" / "Wonder: something to save for".
  - Arriving on a new island after the world flight: today the `next` case says "Welcome back!"
    (`home.ts`). Add a home-start kind for a first visit to an island (keyed off the worlds seen):
    title "A new island!", line "The Orchard's gardens are waiting." (both within `HOME_LIMITS`).
    Tests: `home.test.ts`, and the "Welcome back!" asserts in `smoke.spec.ts` (1164, 1565) if those
    paths change.
  - Today's garden is titled "Today's garden", not its area's name (`app.ts:1447`, screen 29).
  - Today's garden's complete card stops saying it twice. Title: "Today's garden is glowing!";
    sub: the time.
- [x] **A3 Play log behind a build flag** (Q7: on for friends, off for the portal release). There is one production build today;
  the only mode branch is `e2e`. Add a Vite define or mode for the friends build. The e2e build
  keeps the play log, which its tests use. The settings sheet loses a section in release.
- [x] **A4 Labels that wrap.**
  - "Finish the chapter" wraps in the complete card's button (screen 22). Shorten it to "Finish
    chapter", or give the button the row's width when it is the only forward action. Tests:
    `smoke.spec.ts` 1060, 1067; `screens.capture.ts` 234, 236.
  - "Hint · 2 free" wraps on phones. Put the free count in a badge on the button's corner; the
    count stays in the button's spoken label.
  - Check both at 320 px.
- [x] **A5 Plant-sheet pictures fit their card** (Michael, Q8). Each look's picture is cut straight
  across at the bottom: `pieceBox` (`view/island/thumb.ts`) measures the tiles' top corners, the
  props' headroom and a waterfall, but not the side faces that hang below each tile. Take the
  faces' bottoms into the box, so the card scales the piece to fit. At this size the three path
  looks (flagstones, gravel, moss steps) also read as the same bare blocks: check each look's
  surface shows, and if not, zoom the card on the look's own tiles.
  - Test: `pieceBox` contains every drawn shape's bounds for every look in the catalog
    (a unit test over `drawIsland`'s output), so no look can be cropped again.
  - **Landed (2026-12-13).** The box takes in the walls down to the slab, stairs to their top step,
    and headroom for sunflower pots and landings. The test walks every look on both islands; with
    the walls left out, 87 looks fail it. **Finding:** the three path looks are one drawing.
    `pathLook` (`state/island/build.ts`) gives Flagstones, Gravel and Moss steps (the Orchard's
    Flagstones, Bark chips and Clover) the same `path` tiles, so no zoom tells them apart. Giving
    each its own surface is art work under `board-pieces.md`/`garden-worlds.md` (mocked first):
    see **E10** below.

### B. The home screen

- [x] **B0 One state table for the home card.** Before B1, B2, B9 and B10, write the card's states
  into this plan and `garden-worlds.md`:

  | State | When | Shows |
  | --- | --- | --- |
  | Full | The home opens | Place, the news line (when there is news), glow count, main button, Chapters |
  | Collapsed | After the first pan or opened sheet, this visit | Place, glow count, main button, Chapters |
  | Pill | The island nearest the centre isn't the current one | That island's name and glow count; replaces the existing banner (`island.ts:866-904`) |
  | Map | Map view | Collapsed; the glow count and Chapters stay reachable |
  | Hidden | The chapter list, or the chapter, island or ending card is up | Nothing |

  Returning home from Pill goes to Collapsed. A change of state never moves the camera or pushes
  stones under the card (`placeIsland` fits around the card's height): an e2e checks both.
  Collapse is instant under reduced motion, and each state keeps the card's spoken name.
  - **Landed (2026-12-13):** the table is in `garden-worlds.md` (§9, "The home card's states").
    Full and Hidden are built; Collapsed, Pill and Map come with B1.
- [x] **B1 The top card follows the camera** (the Pill row). e2e: pan to the Orchard and the card
  is a pill; Home brings back the collapsed card.
  - **Landed (2026-12-13):** the banner is gone; the card itself turns into the pill, with the
    island's name and where it stands in place of a glow count (an island ahead has none yet). An
    island behind the current one reads "Every garden glows" (was "Reached"); one a world flight
    just reached reads "The bridge is built". Focus on a card button the pill drops moves to the
    main button. Map is Collapsed, as the table says. A resize while the card is collapsed or a
    pill still fits the island around the Full card (`fullCardRect`), so it never moves when the
    card comes back; the e2e catches it.
- [x] **B2 No greeting, a news line** (Q11). `home.ts` loses its greeting titles ("Hello, I'm Pip!",
  "Welcome back!", "You did it!"); what they said that is news becomes one short line on the card
  ("A new island!", "Chapter 3 is glowing", "Every garden glows"), shown in the Full state only and
  within reserved height. Everything else goes. e2e and `home.test.ts` follow.
  - **Landed (2026-12-13):** `HomeWords` is `{ news, go, sub }`; news is null for first, resume,
    waiting and an ordinary next garden. The line is set before the island is fitted, so it never
    changes the card's height while it shows. A tapped stone shows its chapter in the card's name
    and count for a moment, since there is no longer a second line to borrow.
- [x] **B11 Pip's emotes** (Q11). Pip on the island reacts in place of words: waves on arrival, grins
  when a chapter glows, looks in wonder on a new island, dozes after a long time away. A small
  bubble over Pip holds a symbol, never text (heart, "!", a firefly for today's garden), drawn flat
  in the island's style and mocked in `art/` first for Michael to pick. Every emote has a
  reduced-motion path that still shows it (a still face or bubble), and none adds to the card's
  height. Nothing about an emote is needed to play: the card and buttons carry the meaning.
  - **Mocked (2026-12-13):** `art/ui-critique/out/sheet-b11.png` (`islands.ts`, `sheet.ts`), on the
    board for Michael to pick: A, the symbol in a paper bubble (recommended: only the bubble reads at
    the game's size), or B, floating on a glow.
    Round 2 (same day): Michael said that Pip didn't look like the Pip we designed, so the sheet
    now draws the painted Pip of 28 Nov flat (`art/ui-critique/pip-flat.ts`): ink head, big eyes,
    petal wings, wildflower garland, paper-lantern belly with its red tassel. The in-game Pip
    would be redrawn the same way when B11 lands.
    Michael picked the bubble, asking for it to look less like separate shapes: round 3 draws it as
    one outline whose tail curves down to Pip. **Picked (2026-12-13):** that bubble, with the
    painted Pip drawn flat (`pip-flat.ts`) and its faces: wave (smile, arm up, no symbol), heart
    (happy), "!" (wonder), moon (sleepy), firefly (today's garden).
  - **Landed (2026-12-13):** `view/island/pip.ts` draws Pip from `pip-flat.ts` with `--ff-pip-*`
    tokens; the scene bakes the body once per face and size (one blit a frame) and paints the arm
    and bubble live. `IslandScene.emote(kind, stay)` shows one emote for 3.2 s from its first drawn
    frame: heart when a chapter just finished (the home's flight or the chapter card's), wonder the
    first time the home opens on another island, the firefly while today's garden is new, else a
    wave; the doze stays while the welcome gift shows and the gift put away wakes Pip with a wave.
    The wonder moved from the world flight's start to the new island's first opening: under reduced
    motion the camera cuts away from Pip at once, so it was never seen. Close-ups: screens 40 to 44.
  - **Follow-up (Michael, 2026-12-13):** Pip should lead the way to a newly unlocked island: fly
    ahead of the world flight's fireflies and be waiting there when the home opens. Today Pip stays
    by the cottage frame point on each island and only reacts.
- [x] **B3 Plant spots stop swamping the island.**
  - By default one spot glows: the cheapest affordable one, restore spots first (a new band sort;
    today spots sort by price only, `planted.ts`, `app.ts:1213-1231`).
  - The others show when the player taps the Plant button by the coins (the sprout becomes that
    button, with `aria-expanded` and a label). It shows whenever any spot is open, after garden 1
    (D2), not only when one is affordable (`island.ts:417` hides it today), so a short player can
    reach the plant sheet's video (D3). Shown spots: affordable ones glow, the rest are quiet. A
    tap elsewhere hides them; a drag (free panning) does not.
  - All spots hide during a world flight (screen 32).
  - The rings themselves are replaced in E6.
  - e2e: with 215 coins, at most one spot glows by default. Update the planting steps that click
    spots directly (`smoke.spec.ts` 596-703: tree-1, bed-1, row-1, windmill) to open the Plant
    button first.
  - **Landed (2026-12-13):** `suggestedSpot` (`planted.ts`) picks the one; the Plant button is
    named "Places to plant" with `aria-expanded`, and turns gold while open. It shows whenever a
    spot is open; hiding it until garden 1 is solved waits for D2, which moves the starting coins
    there. A spot put away while focused hands focus to the Plant button. New screen `05a`.
- [x] **B4 The rest state.** When every garden glows, Today's garden becomes the main button and
  the disabled Continue goes (`home.ts:59`, `island.ts:320`). Once today's garden is solved, the
  main button reads "A new garden tomorrow", disabled, and focus goes to Settings, as decision 7
  did. Tests: `home.test.ts` `finished`, `smoke.spec.ts` 1192-1193.
  - **Landed (2026-12-13):** the e2e plays today's garden from the main button after the ending
    card, then checks "A new garden tomorrow", disabled, with Settings focused.
- [x] **B5 The welcome gift waits.**
  - "+10 from the fireflies" stays until the first tap or 8 s, not 4.2 s (`game.css`
    `.ff-home-gift`). If D3's welcome double is on offer, its control stays until the island closes
    (no timers).
  - The coins count up while it shows. Under reduced motion it shows without the count, and goes on
    the first tap.
  - **Landed (2026-12-13):** the chip rises in (0.4 s) as the coins count up (0.9 s), then stays
    until the first pointer or key anywhere, or 8 s, and fades. Under reduced motion only a tap or
    key puts it away. The welcome double waits for D3.
- [x] **B6 The dot nav says what it is.** The current island's name sits under its dot, always
  visible (no hover needed). Long-press shows any dot's name and doesn't fire its jump.
  - **Landed (2026-12-13):** the name of the island in view (the dot marked current) sits under its
    dot, in paper colour on the sky; the island's space gives up 22 px for it. A press held 0.45 s
    names that dot in gold for 1.5 s after the lift, and the click it ends in flies nowhere. The
    dots' own labels still name them for screen readers.
- [x] **B7 Chapter stones you can see.**
  - Mock first, on the island board in `art/island/`: stones bigger, numbered and lit as chapters
    finish.
  - During the stone-to-stone flight the camera eases toward the flier; under reduced motion it
    cuts to its end.
  - Screen 24's moment must read at 360 px.
  - **Mocked (2026-12-13):** `art/ui-critique/out/sheet-b7.png`, drawn with the game's island
    renderer at 360 px, on the board for Michael to pick: A stone lanterns (recommended), B numbered
    stepping stones, C today's stone taller with a numbered seal.
    Michael picked A, the lanterns, "maybe a bit big"; round 2 showed them at a fifth and a third
    smaller, and he kept the size first posted. Round 3 gives them their own colours, not the grass
    cap and the island's block sides: pale stone with a plum cap, timber with a plum cap, or pale
    stone with the cottage's red cap. **Picked (2026-12-13):** pale stone with the plum cap, at the
    first size (`LANTERN_LOOKS['lantern-stone']` in `art/ui-critique/islands.ts`): the post and box
    `#e6dccb` lit / `#c2b4a2` shade, the cap `#5e4b68` / `#493a55`, which become theme tokens when
    B7 lands; the window gold when the chapter is done, plum ahead, the number in Young Serif on it.
  - **Landed (2026-12-13):** `kit.lantern` (props.ts) replaces the stone prop; `drawIsland` sorts
    the lanterns with the island's pieces (`stones` gives each window's state) and the rules check
    what hides one at its drawn height (`STONE_TALL`, tested equal to `LANTERN.top`). Each stone's
    button covers its lantern and carries the chapter's game-wide number on the window, placed from
    `LANTERN` through CSS variables. The camera ease during the flight was not needed: both flights
    start just after the home fits the island (and the home is inert under the chapter card), so
    both lanterns are always in view; screen 24 reads at 360 px.
- [x] **B9 The chapter list replaces the card** (the Hidden row). It doesn't stack under it
  (screen 12); Escape or Chapters again brings the card back.
  - **Landed (2026-12-13):** on a phone the sheet opens at the card's top edge over the hidden card,
    with its own head (the island's name and Close), since the card's Chapters button is covered.
    Focus moves to Close; Escape or Close bring the card back and focus Chapters. Wide screens keep
    the standing list under the card.
- [x] **B10 Cards hide the home card** (the Hidden row; screens 23, 31, 36).
  - **Landed (2026-12-13):** the chapter card (and the island and ending cards, which are the same
    card) hides the home card while it is up: one CSS rule, since the card's layer follows the
    home in the page. The e2e checks it, and fails without the rule.

### C. The garden screen

- [ ] **C1 One number per garden** (Q3: A).
  - The title is the place in its chapter ("Garden 3"), with a small-capitals line under it:
    "CHAPTER 2 · NO. 13" (`status.ts:228`). The title area reserves that line's height in every
    garden so the board doesn't move. The title is the `h1.ff-title` above the status card
    (`screen.ts`): check it fits one line at 320 and 360 px, the side column keeps its height, and
    the moon, placed against the title's last letter, still sits right.
  - The top bar keeps the difficulty and the dots but drops "1 of 10", which the title now says.
  - Every other place a garden number shows picks one form: the complete title ("Garden 155 is
    glowing!"), Continue's "Back to garden N", the journal, the bonus and daily titles, and the
    spoken labels.
  - Tests: `status.test.ts:72`; `smoke.spec.ts` "every garden shows its running number…"
    (1636-1663).
- [ ] **C2 Red only for real mistakes.**
  - The `glow` tone (hints, tips, chapter intros) takes ink for the title, with a mark beside it
    for news. The mark is deep gold or an outlined gold: `--ff-gold` on paper is 1.3:1, and graphics
    need 3:1.
  - `warn` keeps red.
  - Contrast ratchet in `tests/contrast.test.ts`; status card height check at 320 and 360 px.
- [ ] **C3 A jar that counts for you.**
  - Up to 10 fireflies: the circles, as today.
  - Above 10: the slots go; the filling lantern and its "N of M fireflies left" stay (they exist
    already, `screen.ts`). The jar's spoken label keeps the count.
  - Status card height check; reduced motion still shows the fill.
- [ ] **C4 The complete card says less.**
  - Drop "Chapter 1, garden 5 of 10" (the title says it after C1, so C4 lands after C1); keep the
    time. In the wide band the title hides under the complete card (`screen.ts`), so keep the line
    there or keep the title visible.
  - The first time a leaf is earned, a line under the coins: "Leaf: solved with no hints". It shares
    one reserved line with D2's "Pip's gift" (the gift wins on garden 1, the leaf line shows the
    next time).
  - Complete card height check at 320 and 360 px. Tests: `status.test.ts` 92-95 (`completeLine`).
- [ ] **C5 Laptop layout.**
  - The wide band keeps the phone's button order: Undo, Reset, Hint (`screen.ts` prepends Hint
    today).
  - The side panel's gear goes beside the coins, and the moon clears the progress dashes
    (screen 39).
  - The wide home brings the card and the main button together on one side (screen 38).
- [ ] **C6 Dark tiles stand off the night.** Raise the dark tile's contrast against the play
  screen's sky in every world's tint (`BOARD_TINT_TOKENS`), checked by the contrast ratchet. Runs
  after the E4 decision (Q6), which may absorb it.
- [ ] **C7 Big gardens on phones (investigate).**
  - A 10 × 10 garden at 390 px puts clue numbers near 10 px (screen 17).
  - Measure the smallest clue number across the launch pack at 320 and 390 px.
  - If it is under about 13 px, propose a floor (bigger digits on the bush, or less margin around
    the board) and ask.
- [ ] **C8 Blank bushes taught?**
  - Bushes with no number first appear in chapter 1, garden 7 (`c1-teach-2`), with no line about
    them.
  - Teach them with a one-time tip on the first garden that has one: a new `TipId` in `teach.ts`,
    added to the save's `TIP_IDS` validation (`save.ts`, `save.test.ts`). Chapter openings come from
    the manifest's `intro`, generated by `scripts/launch-plan.ts`; chapter 1 has none, so a tip is
    the lighter change. Measure it against the status card.

### D. First launch, starting coins and the coin double

- [ ] **D1 The intro** (Q4: A, set by hand; its last beat Q10's take C, with no words, Q11).
  - **Art:** the Rose Bed with every spot planted in its first look, drawn by the island renderer
    from a full `planted` map, plus the wordmark.
  - **Sequence:** the full-bloom island with the title (about 2 s) fades over about 1.5 s to the
    bare island, then Pip up close (Q10 take C) looks back at the dark island and turns to the
    player, and "Light the first garden" glows. No words but the title and the button (Q11).
  - **Rules:** first launch only (a saved flag, parsed as untrusted). A tap, Enter, Space or Escape
    skips to the end from the first frame. It is announced, and the home behind it is inert while
    it plays. Reduced motion is a single crossfade. Nothing plays when a save already exists. Audio
    stays silent until the first gesture.
  - **Portal timing:** `gameplayStart` comes later (when solving starts), so the risks are time to
    first interaction and load. Measure the bake of both islands on a throttled CPU (a painter took
    1.5 to 2 s on a mid phone); the Phase 3 adapter reports loading finished at the first frame,
    not the intro's end.
  - **Tests:** a test hook or setting skips the intro in e2e and in `npm run screens`. e2e: the
    first launch shows the title, a tap skips, a reload doesn't replay.
  - **Evidence:** a clip and the reduced-motion path.
  - `/security-review` (storage).
- [ ] **B8 The game's name on the home** (Q4: A; lands with D1). The wordmark sits above the
  card on first launch and in the intro. On later visits it is small, in the card's head, or
  absent; Michael picks with the mock.
- [ ] **D2 Starting coins after garden 1.**
  - The wallet credits `startingCoins` with why `start` on the first garden's solve, not on the
    first open (`wallet.ts:36`). The complete card shows it as Pip's gift, on the line it shares
    with C4's leaf line.
  - Plant spots and the Plant button stay hidden until then.
  - **Old saves:** the save keeps no coin history, and the event log is capped at 2000, so neither
    can show "already given". Rule: a new saved flag records the gift; a save that has a wallet but
    no flag counts as already given (every existing save got its coins at construction, solved or
    not). The flag is validated in `parseSave` with `save.test.ts` coverage, and garden codes
    (`gardenCode.ts`) carry it so a code moved to a fresh device neither misses nor repeats it.
  - **The model:** `building.ts` moves day 0's start earning to after garden 1. The target "a first
    piece by the third garden" must still hold; add the new promise as its own test: about every
    player can plant right after garden 1.
  - **Tests to update:** `state.test.ts:321-322` (start coins at construction); `smoke.spec.ts`
    101, 117, 290, 299-312, 516-526 (the path affordable on a fresh launch), 728, 749, 759, 1673.
    Add a complete-card height e2e at 320 and 360 px with the gift line.
  - `/security-review` (storage, garden codes).
- [ ] **D3 The double moves and spreads** (Q5 and Q9 answered: the caps and rhythm in Q5, at most one new-style offer per visit).
  - **Off the island card:** the decision is in `app.ts` (the island and ending cards, `doubler:
    this.platform.rewardedAds && bonus > 0`, around 962 and 975); drop it there when the card ends
    an island (Build the bridge) or the build. `chapter.ts` only draws it. Update the captions in
    `screens.capture.ts` (240, 299).
  - **Plant sheet when short:** under a spot's price, "You need 15 more. Watch a video for +30".
    Capped (Q5), with the day it was last used saved device-only like `giftDay` and parsed as
    untrusted.
  - **Welcome gift:** its own control beside the gift (the chip is `pointer-events: none` and
    already shortens at 320 px): 44 px tall, labelled, staying until the island closes. The offer is
    saved once per gift, so a reload or an ad that finishes after it has gone pays nothing. Moving
    on is the decline, as with the garden doubler. Measured at 320 px.
  - **Today's garden:** the complete card's doubler, on the rhythm in Q5. It needs its own wallet
    method (`creditGardenDoubler` logs `garden-doubler`) and its own offer state (`gardenOffered`
    only covers first main solves).
  - **Logging:** new `OFFER_KINDS` and `COIN_WHYS` in `packages/core/src/events.ts`
    (`plant-video`, `welcome-doubler`, `daily-doubler`), validated, with `events.test.ts`; update
    `docs/references/analytics.md`.
  - **Ad readiness:** `Platform` has only `rewardedAds`, a build-level flag. Add a readiness check
    (for example `rewardedReady()`, inside `platform/` per the ratchet) and use it for every
    rewarded offer, old and new; note it in ARCHITECTURE. Each offer gets a midgame-skip flag like
    `gardenOffered`, for Phase 3's midgame ads.
  - **The model:**
    - Add `plant-video`, `welcome-doubler` and `daily-doubler` to `CoinSource` (`building.ts`).
    - Welcome and daily doubles are per-day earnings × `adTake`.
    - The plant video can't be simulated inside `playBuilder`, which earns before `buyPieces`
      spends. Model it as a capped per-day earning × `adTake`, and record that approximation in
      `world-economy.md` §6.
    - Stop paying `chapterDoubler` when a chapter ends an island and at the build's end
      (`building.ts` pays it at every chapter end today).
    - Re-run the price search (`world-economy.md`, method D). The Rose Bed's on-time share (51%,
      bounds 0.4 to 0.65) will rise, so expect new prices in `state/island/catalog.ts` for the Rose
      Bed and the Orchard, put late (chapter 4 and 5 spots) as §5 says, and a new
      `reports/build-economy.json`.
    - Report each profile's on-time share before and after. Per-day extras favour slow players
      (puzzlers and experts are near 30% today); ask Michael if they drop more than a few points.
  - **Ad rules:** optional and rewarded only; never in the same break as a midgame ad; offered only
    when an ad is ready. Add the new placements to the ad table in "Firefly Garden Project Plan.md".
  - `/security-review` (ads, storage).

### E. The look: islands, board, cards and sheets

Mock before code. Each mock goes in `art/` and Michael picks, as with the board colours.

- [ ] **E1 No black on screen** (Q2: B).
  - Chrome outlines move from `--ff-sumi` to a plum chrome line (a new token, a deep shade like the
    island's `outline`). Selected segments become a gold pill with plum text inside the plum track
    (plum on gold is checked by the contrast ratchet).
  - The board's own ink is already tinted per world and stays.
  - Contrast ratchet for every new pair.
- [ ] **E2 Grain only on big cards.** The status, complete, chapter and plant cards and the sheets
  keep the paper grain. Pills and buttons go flat paper (`game.css` grain rule covers them today).
- [ ] **E3 Tiles lit from the upper left** (Q6: "maybe A"; last in E, and shown to Michael in the
  game before it lands). Each board tile gets a thin lit edge on
  its left and a shaded one on its right, like the island blocks, baked per size in `view/art/`.
  Mock in `art/board-look/` round 3 alongside E4.
- [x] ~~**E4 The board on an island slab**~~ Dropped (Q6: Michael doesn't like the slab). The 12 Dec
  pick stands; nothing to update.
- [ ] **E5 One red** (Q8). The primary button keeps `--ff-seal` (`--ff-on-seal` on it, 4.8:1); the
  mushroom cottage's cap moves into the same family: `--ff-isle-cap` `#d65a58`, `--ff-isle-cap-lo`
  `#b2424a`. No red text apart from `warn` and Expert's difficulty word (by design,
  `--ff-level-expert-text`, `smoke.spec.ts:1648`). Re-run `node scripts/island-compare.ts` and
  update `garden-worlds.md` §6 for the cap.
- [ ] **E6 Plant spots drawn as part of the island.** Small stakes or seed markers in the island's
  style replace the dashed gold rings, and one glows (B3). Mock on the island board; check them in
  clusters, as the placement rules ask.
- [ ] **E7 One primary colour.** The plant sheet's Plant button becomes the primary red, not green
  (`game.css:361`).
- [ ] **E8 One way to close.** Bottom sheets close with Not now or Done at the bottom; full pages
  (the journal) with ✕. Write it into `docs/design/assets.md` and make the sheets match.
- [ ] **E9 The Glade's spore drifts.** Kept as picked (Q1); thin the specks only if a side-by-side with the island still jars.
- [ ] **E10 Path looks you can tell apart** (found in A5). Each island's three path looks draw the
  same `path` tiles. Give each its own surface (flagstone joints, gravel specks, moss or clover
  tufts, bark chips) on the tile top, flat and baked like the rest of the island, mocked in
  `art/island/` first for Michael to pick; then the plant sheet's cards differ by themselves.

### F. Evidence and the board

- [ ] **F1 The capture covers the new screens.** Add a `shot()` for each new screen and re-run
  `npm run screens`:
  - the intro, its first frame and its last;
  - the settings footer (A1), and settings without the play log (A3);
  - each home card state (B0), the rest state (B4) and the chapter list (B9);
  - the Plant button showing every spot;
  - the wordmark home (B8);
  - the new garden title, and a jar above 10 fireflies (C3);
  - the plant sheet when short, the welcome gift with its double, and the daily's doubler.
- [ ] **F2 The board refreshed.** Swap each changed screenshot in place, keeping Michael's
  feedback. Move each verdict in the critique table as its fix lands.
- [ ] **F3 Living docs.** Update CHANGELOG, ARCHITECTURE and ROADMAP as slices land, and every doc
  in "Earlier decisions these change" with its slice:
  - `world-economy.md` §§1, 3-7, 9 (prices, the plant video approximation, the glow rule);
  - `2026-12-11-building-economy.md` (decision 5, target 1);
  - `2026-12-11-return-coins.md` (§1, §3);
  - `2026-12-11-island-home.md` (decision 7) and `2026-11-28-home-screen.md` (the intro line);
  - the ad-placements table in "Firefly Garden Project Plan.md";
  - `docs/references/analytics.md` (coin whys, offer kinds, any intro event);
  - `assets.md` (E8, E5) and `garden-worlds.md` (B0, and E if it changes the look).
