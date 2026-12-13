# Build the walled Orchard (2026-12-13)

Michael approved the walled Orchard (`art/worlds/picks.ts`): a flat 11 x 11 square walled by its
own trees, rows of apple, pear and plum trees down every other line, a windmill in each of the
three corners opposite the swing tree, the well at the crossroads in the middle, the swing tree on
a terrace in the left corner. This plan builds it into the game in place of the L-shaped Orchard.

## What stays

- **The catalog** (`catalog.ts`, `ORCHARD`): the same 23 spot ids, look ids, chapters, bands,
  prices and requirements, so saves, the economy and its test are untouched. Only spot names that
  describe the old shape change ("Terrace patch", "Cliff wall" and so on), and the windmill spot
  becomes three windmills.
- **The hero, the friend, five chapter stones,** burrow doors (fewer: a flat island has one
  terrace wall).

## Steps

- [x] **1. A frame per island.** The home draws the island it centres on in `ISLAND_FRAME`
  (420 x 470, sized for the 9 x 9 Rose Bed); 11 x 11 is wider. `islandFrame(island)` widens the
  frame for an island that needs it and is `ISLAND_FRAME` itself for every island that fits, so the
  Rose Bed (and `scripts/island-compare.ts`) draw exactly as before. `islandContent(island)` widens
  `CONTENT` the same way for placing it on screen. The home (`ui/island.ts`), the chain's bodies
  and `chainFrame` use them.
- [x] **2. The island** (`orchard.ts`): the walled Orchard's ground, terrace, stairs, paths, faces,
  stones and spots. Rows fill whole lines; every look keeps the placement rules (the island test
  checks every look). The entrance is a gate on the front-left face, where the Rose Bed's bridge
  lands; the far landing is at the end of the cross path on the back-left face, where the bridge to
  the Glade leaves.
- [x] **3. The chain** (`chain.ts`): the Orchard's place and its two bridges' ends; the Glade and
  the "???" islet move back to keep their bridges' lengths.
- [x] **4. Evidence:** unit tests, typecheck, build, e2e; screenshots of the Orchard bare, part
  planted and finished, and of the chain, at phone and desktop sizes.
- [x] **5. Reviews, docs** (CHANGELOG, ARCHITECTURE, ROADMAP, garden-worlds.md section 7), commit.

## Found on the way

- The map's whole-chain view measured every island from the Rose Bed's origin, so from the Orchard
  it pushed the chain off one side (worse now the Orchard is bigger). `chainFit` now takes each
  island's own box; a browser test opens the map from the Orchard and checks it.
- The far landing sat behind a tree (rule 8), so a stepping stone takes that tile.
- A tap picked the island with the nearest middle, so the Orchard's swing-tree corner flew to the
  Glade. Taps now hit-test island footprints (`chainIslandAt`; `chainTapTarget` falls back to the
  nearest middle for a tap on a bridge).
- Pip hung at a frame point tuned for the Rose Bed, over a windmill corner on the Orchard. Each
  island now says where Pip hovers (`Island.pip`).
- Plant-sheet cards drew a look's every piece, so a row or the three windmills shrank to a speck.
  A card shows the pieces within three tiles of its spot (every Rose Bed look fits that).
- The home's first show takes 5 to 7 s at 1280 px in this container's headless Chromium. A profile
  puts nearly all of it in the scene's `drawImage` of the baked islands, and the commit before the
  walled Orchard is as slow, so it is the software renderer, not this change. The home-fits test
  waits for it with a named timeout (`HOME_SHOW`). Worth timing on a real phone.
- Taps on an island's walls and plinth now count as that island (the correctness review found the
  Orchard's west corner flew to the Rose Bed), and where two islands' solid parts meet the front one
  wins.
- Merging develop (the UI critique, #31) into this work:
  - Pip moved to develop's lantern-belly spot, so each island's `pip` point moved with it.
  - The lanterns draw in each island's own frame.
  - The dot and last-chapter browser tests now count the Glade.
  - Develop's new card test caught the windmill's sails running past its card, so `pieceBox` takes a piece's spread.
  - The welcome gift's 8 s wait now runs on the page's frames, as the coin count-up already did (`frameClock`). Before, the island's first bake used up the wait unseen, and a browser test failed.
