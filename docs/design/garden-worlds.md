# Garden worlds: the spec for the island home

How the garden home looks and how its worlds are built: one floating island per area, joined in a
chain, which replaces the old home screen and map. This is the reference for building the Rose Bed
island and for designing every world after it. It records what Michael has decided, the rules the
art must follow and the steps to add a world.

- **Status:** art direction agreed (2026-12-11). A few questions are still open (section 10).
  Nothing is built in the game yet; the build plan comes next, in `docs/plans/`.
- **Design source:** the "Garden home" page of the design canvas
  (https://claude.ai/artifact/JYTEsJmpHaWKATru6UMvDG), rounds 1 to 5.
  - The current boards are in round 5: *Soft line · the Rose Bed*, *The tile kit · 28 pieces*,
    *A palette per world* and *Clusters · doors and pools*.
  - Rounds 1 to 4 are history. Rounds 3 and 4 still show the older ink-line tiles and the
    problems this spec's rules fix.
- **Economy:** what pieces cost and how they are earned is in
  `docs/plans/2026-12-11-building-economy.md`; how to price a world is in
  `docs/design/world-economy.md`.

## 1. Decisions so far

| Date | Decision (Michael) |
| --- | --- |
| 2026-12-10 | **The garden becomes the home screen.** It is an isometric diorama, and it replaces today's home screen and the separate map |
| 2026-12-10 | **A floating island**, seen a little closer (canvas options A and C) |
| 2026-12-10 | **A chain of islands**, one per area, joined by bridges, that the player drags through with a finger |
| 2026-12-10 | **Free panning**, with no snap to an island. Arrows, dots and a zoomed-out map still jump between islands |
| 2026-12-10 | **Reached islands you haven't finished are blurred** but still visible (the round 3 blur level). **Planned islands not yet designed** are dark silhouettes labelled "???" |
| 2026-12-10 | **Burrow doors** in the island walls become a feature (section 5) |
| 2026-12-10 | **The tiles carry the whimsy.** Tiles are carved, architectural blocks with terraces, stairs, arches and stepped plinths, in the general spirit of Monument Valley. We take that game's mood only, never its structures, characters or levels |
| 2026-12-11 | **Flat colour with a soft outline.** Michael liked flat colour best but wanted the ink line's definition (the mushroom cottage was the example). The outline is a deep shade of the world's own colour, never black |
| 2026-12-12 | **The board keeps its ink and wash, in its world's colours.** Two mock rounds (`art/board-look/`): flat blocks and a board-as-island lost the lit paper tile, so the board keeps today's shapes, takes the Rose Bed's colours (plum ink, violet dusk, warm stone edges, sea-green moss) and each world tints its own gardens. [Plan](../plans/2026-12-12-board-colours.md) |
| 2026-12-11 | **Dusk indigo and plum** is the Rose Bed's look. Whether every world shares it or each world gets its own palette is open (section 6) |
| 2026-12-11 | **Planter beds sit just a little above the ground.** They are not boxes standing on a tile (round 5's first try) and not sunken soil (round 4) |
| 2026-12-11 | **A big tile kit** with many options, for building many worlds |
| 2026-12-13 | **Islands vary in shape.** The Rose Bed stays as built; the Orchard takes the walled-garden shape (flat, in a hedge wall, rows of trees, the swing tree on a corner terrace); the Glade is the fairy ring. Mocks: `art/worlds/` |
| 2026-12-13 | **Future worlds** beyond the eight (all liked except the archipelago): Snail's Spiral, Hedge Maze, Honey Meadow, Tide Pool Cove, Cloud Terraces, Prism Falls, the Frost Garden (seasonal), and two built on overhangs, the Crystal Grotto and the Great Stump (`art/worlds/`) |
| 2026-12-11 | **The quality bar:** no piece may overlap a neighbouring tile or hang off the island in a way that looks wrong. Every piece is checked in clusters, not only on its own |

## 2. The archipelago

- **One island per area.** The 8 launch areas are the ones in `scripts/launch-plan.ts`: Rose Bed,
  Orchard, Mushroom Glade, Moon Meadow, Lantern Walk, Koi Pond, Stone Bridge and Old Greenhouse.
  More areas arrive as content updates, each as a new island at the end of the chain.
- **The chain climbs.** The islands zigzag up the screen, alternating left and right, so dragging
  up means going forward. Each island is one step further back and higher than the one before.
- **Bridges.**
  - A plank bridge joins each island to the next. It starts on a terrace of one island and lands
    on a terrace of the next, never on a cliff face.
  - A bridge stands, lit (lamps on its posts, flags), once the island it leads to is reached.
    Until then it is a dotted ghost line: finishing the world before it is what builds it. The
    world's fireflies lay it plank by plank as they fly across (Michael, 2026-12-11; plan
    assumption 10).
  - The bridge to a "???" island is a dotted ghost of a bridge.
- **Island states:**

  | State | What it means | How it looks |
  | --- | --- | --- |
  | Current | The island with the player's next garden | Sharp and fully lit, with fireflies |
  | Reached, finished | Every garden on it is grown | Sharp. Its friend sits at the burrow door |
  | Reached, in progress | Started but not finished | Sharp; the lamps light as chapters finish |
  | Planned | Designed but not reached | Blurred (baked, see section 9), with no fireflies |
  | Mystery | Not designed yet | Dark silhouette with a "???" pill |

- **Navigation:**
  - The camera opens on the current island.
  - Drag pans freely and glides on release. Pinch or ctrl-scroll zooms out to the whole chain.
  - The arrows and dots jump island to island. The island in view is named under its dot, always;
    a long press on a dot names it without jumping.
  - The map button shows the whole chain, and tapping an island flies there.
  - The home card turns into a pill naming whichever island is nearest the centre, when it isn't
    the current one (§9).
- **Screens:**
  - Phone portrait is the main frame.
  - Tablet portrait is closer, and you drag to look around.
  - Desktop and phones turned sideways add a garden list panel beside the chain.
  - Mocks for all three are in round 3.

## 3. Island anatomy

Measurements are in design pixels at 1×, on a **2:1 isometric grid with tiles 40 px wide and 20 px
deep**. Tile coordinates are `(i, j)`: `i` runs down to the right, `j` down to the left.
A point is `P(i, j, z) = (ox + (i − j)·20, oy + (i + j)·10 − z)`.

- **Footprint.** The Rose Bed is 9 × 9 tiles with two corners cut, at (8, 0) and (0, 8).
  - Cut corners and uneven edges keep an island from reading as a square slab.
  - Smaller islands (mystery islets, peeks of the next island) are 4 to 7 tiles.
- **Terraces.**
  - Heights step in units of **14 px**. The Rose Bed has ground at 0, a middle terrace at 14 and a
    top terrace at 28.
  - The top terrace holds the island's hero piece (section 7).
  - Terraces step back toward the top of the island, so every wall faces the camera.
- **Stairs** join terraces, one tile wide, in 4 steps per 14 px. A path leads into every stair from
  both ends.
- **The slab.** A ground-level tile is a block 16 px tall.
- **The plinth** hangs under the island:
  - **Layers:** 4 layers, each 18 px tall, stepping inward.
  - **How it shrinks:** each layer keeps only the tiles whose four neighbours were all in the layer
    above.
  - **Colour:** each layer is darker than the one above, using the plinth tokens in section 6.
  - **Arches:** the second layer has small arches about every fourth tile.
- **Walls.**
  - Any face that drops to a lower tile or to the void is a wall.
  - Terrace walls can hold doors, windows and arches; outer cliffs only windows and arches.
    Section 5 has the rules.
- **Water** may leave the island only over a pool's outer lip, as a waterfall (section 4).
- **Overhangs.** A tile may be a slab with open air under it (`Tile.under`, its underside's
  height): a ledge, a shelf fungus, an arch's span over a chasm.
  - It stands on no plinth, and the walls of the tiles beside it run down past it to the slab's foot.
  - It casts a shadow 10 px deep on the walls it juts from.
  - Rule 13 says what holds it up.

## 4. Art style

### Light and colour

- **Flat colour.** Each surface is one colour: no gradients on tiles, no texture, no grain.
  - The only gradients are the sky, the glows and the fade at the bottom of a waterfall.
- **Light comes from the upper left:**
  - Tops are lightest. Left faces are lit (`stone, lit face`); right faces are shaded
    (`stone, shaded face`).
  - Round props have a lit left half and a shaded right half (trees, bushes, the mushroom cap).
- **A light rim** marks the front edges of a raised top, 1.2 px wide. It is white at 32% on the
  lit edge and 16% on the shaded edge.
- **Shadows:** each prop casts one flat ellipse under itself, `#20182e` at 28%. No cast shadows
  across tiles.
- **Glow** is the only soft light: lamps, doors, windows, fireflies and the glowing mushrooms. It
  comes from the shared glow gradients, warm gold (`#fff1c4` → `#ffd98a`) or teal for the Mushroom
  Glade.

### The soft outline

- **Colour:** the world's `outline` token, a deep shade of its own palette (plum on the Rose Bed),
  never black (`sumi`).
- **Widths at 1×:**

  | What | Width |
  | --- | --- |
  | Block faces and cliff edges | 0.9 px at 90% opacity |
  | Props (trees, lamps, gate, columns) | 0.8 to 1.0 px |
  | The hero piece (the mushroom cottage) | 1.1 px, the heaviest line on the island, so it reads first |
  | Small details (blooms, fruit, koi) | 0.5 px |

- **Where it goes:**
  - On every side face of a block.
  - On a top's edge only where that top meets the sky or a lower tile.
  - **Never between two tiles of the same height**, so a lawn or a terrace reads as one calm
    surface.
- Tops have no outline of their own.

### Motion

- Motion is small and slow:
  - chimney smoke;
  - fireflies drifting;
  - water running down a fall, and a gentle puff where it lands in a pool;
  - a sleeping cat's "z";
  - a hopping frog.
- **Reduced motion:** every animation has a reduced-motion path that lands the final state, as
  `apps/game/test/motion-css.test.ts` requires today. Smoke shows as a still puff; water and
  fireflies hold still.

## 5. The tile kit

The 28 pieces on the round 5 kit board are listed below. Each is one tile unless noted.
Sizes are at 1× on a 40 px tile.

| Group | Piece | Rules |
| --- | --- | --- |
| Ground | Grass block | Top in the world's two grass colours, alternating per tile |
| Ground | Half step | A block 4 px tall: for borders and small rises |
| Ground | Tall block | A block 30 px tall: for towers and the hero's terrace |
| Ground | Path | Top in `path`. Paths connect: every stair, gate and bridge has a path into it |
| Ground | Stairs | 4 steps per 14 px, along `i` or `j` |
| Ground | Ramp | A smooth slope over one tile, for paths only |
| Ground | Plinth | The stepped base under every island (section 3) |
| Planting | Raised bed | **A bed sits 4 px above the grass inside a low stone kerb, with soil filling the top.** Neighbouring beds at the same height join into one bed with one kerb around the outside. Never a box standing on top of a tile |
| Planting | Seedling bed | A raised bed with seedlings |
| Planting | Long bed | Two or more beds in a row, joined |
| Planting | Bloom bed | A raised bed with flowers on stems |
| Planting | Hedge | A flat-topped block of leaf, about 0.8 of a tile wide |
| Planting | Topiary | A cone of leaf |
| Planting | Fruit tree | A round canopy on a trunk, with fruit in the world's bloom colour |
| Water | Pool | **The water sits 4 px below the rim.** The rim is the `path` colour, 0.12 of a tile wide. Neighbouring pools at the same height join into one pool with one rim |
| Water | Fountain | A pool with a short column and two arcs of spray that land inside the water |
| Water | Channel | A narrow strip of water across a grass tile, for joining pools |
| Water | Waterfall | **Water leaves a pool only through a gap in its outer rim.** It runs flush down the cliff face, the width of the gap. It either lands in a lower pool (with a puff) or falls past the plinth and fades to nothing. No mist hanging in mid-air |
| Water | Glow mushrooms | A tall and a short mushroom, with a teal glow on the Mushroom Glade |
| Water | Moonstones | Standing stones, one tall and one short |
| Water | Bench and cat | A bench with a sleeping cat and a drifting "z" |
| Built | Arches | Dark arched openings in a wall, 0.4 of the face wide |
| Built | Windows | A small arched window, lit or dark, 0.24 of the face wide, high in the wall |
| Built | Burrow door | A lit round-topped door, 0.32 of the face wide, with a step on the ground in front. A friend can live behind it |
| Built | Column | A round column with a cap |
| Built | Gateway | A rose arch over a path tile, standing inside its tile |
| Built | Lantern | A lamp post with a warm glow |
| Built | Glasshouse | A small glass house with a warm inside, on a path base |

The Water row also holds the three standing props (mushrooms, moonstones, the bench); they share
the row only because it had room.

**Burrow doors as a feature.** Each island has a few burrow doors in its terrace walls:
- When a chapter or the whole island is finished, a friend moves in behind one of them. The door
  lights up, and the friend sometimes peeks out.
- Doors are rewards, never something to buy (see the economy plan).
- Which friend lives on which island is still to decide (section 10).

## 6. Palettes

- **What every world shares:**
  - the night: indigo sky, stars and moon;
  - the soft outline and its widths;
  - the gold glow and the fireflies;
  - the chrome around the scene (`paper`, `sumi`, `seal`).
- **What each world changes:** its outline colour, stone, grass, flowers, water and sky tint.
- **The open question:** one dusk palette everywhere, or a palette per world? The recommendation
  is a palette per world inside one shared dusk, as on the round 5 board *A palette per world*.
  The chain still reads as one place, and each island is recognisable at a glance from across the
  map. While you pan, the sky behind the islands can blend from one world's tint to the next.

These values are the design source. When built, each becomes a token in
`apps/game/src/theme.css` (for example `--ff-world-rose-grass`), read by name like the board's
tokens. They are never hardcoded.

| Token | Rose Bed | Orchard | Mushroom Glade | Moon Meadow | Lantern Walk | Koi Pond | Stone Bridge | Old Greenhouse |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sky top | `#17163a` | `#241a38` | `#0c1d2a` | `#11173a` | `#170f28` | `#0d2035` | `#16172b` | `#10202a` |
| sky middle | `#2a2552` | `#5a3a58` | `#14363f` | `#26376a` | `#3a1f3c` | `#1d4864` | `#30304d` | `#2c4a4c` |
| sky horizon | `#4a3866` | `#b2675c` | `#285757` | `#5868a2` | `#7a4138` | `#3f8296` | `#5d5879` | `#7a9a78` |
| outline | `#3b2745` | `#4a2a36` | `#14302f` | `#283055` | `#3d2228` | `#163a4a` | `#2c2a40` | `#1f3a34` |
| grass | `#86b89a` | `#a9c78b` | `#5fa596` | `#aebfd8` | `#7fa77e` | `#7cc3a8` | `#93b393` | `#9fd09c` |
| grass alt | `#7cb092` | `#9fbf82` | `#56998b` | `#a3b5d0` | `#76a076` | `#73b99f` | `#89aa8a` | `#95c793` |
| moss cap (lit) | `#5f8f76` | `#7c9a63` | `#3f7a6e` | `#8392b3` | `#5e7f5d` | `#589882` | `#6d8c6f` | `#73a571` |
| moss cap (shade) | `#4c7663` | `#677f52` | `#33665c` | `#6f7d9e` | `#4d6a4d` | `#4a826f` | `#5b775e` | `#618d60` |
| stone, lit face | `#e3b796` | `#f2c79c` | `#93b8a6` | `#dadfee` | `#eab983` | `#f2d4bb` | `#cec8da` | `#f1e5cd` |
| stone, shaded face | `#a8746f` | `#bb8166` | `#5b8274` | `#9198b8` | `#a9704e` | `#c28d8a` | `#8b85a6` | `#b7a385` |
| path and rim | `#efe2cc` | `#f6e6c8` | `#d8e6d6` | `#eef0f7` | `#f2dcb4` | `#f7ece0` | `#e7e3ee` | `#f8f2e2` |
| bed kerb (lit) | `#f0d6bd` | `#e9b98a` | `#a9c7b4` | `#c9cfe3` | `#d9a46c` | `#e8c3ac` | `#bdb6cc` | `#d9cdb0` |
| bed kerb (shade) | `#c4928a` | `#a9704f` | `#6d8f80` | `#8a91b0` | `#99643f` | `#ad7f7d` | `#7f7898` | `#9c8b6c` |
| soil | `#5a3d44` | `#6a4636` | `#2f3f3a` | `#454a68` | `#4f3428` | `#41474f` | `#46424f` | `#4a4434` |
| water | `#79c1cf` | `#86c6c4` | `#6fd0c8` | `#9fd4ec` | `#7fb8c4` | `#6fd3dc` | `#8fb9cf` | `#a8e0d0` |
| leaf (lit) | `#6fae8c` | `#9cc77f` | `#57a08a` | `#9fb2cf` | `#6f9e70` | `#6ab39a` | `#82a885` | `#86c38a` |
| leaf (shade) | `#4e8a72` | `#6f9a5e` | `#3c7a68` | `#7486a8` | `#4f7d55` | `#4c907b` | `#5f8a66` | `#5f9a66` |
| bloom 1 | `#f4a3b8` | `#ef8a6f` | `#8ff0e0` | `#ffffff` | `#ffc35e` | `#ff9a7a` | `#cdb8ff` | `#fff1c4` |
| bloom 2 | `#f7c1cd` | `#f3c55e` | `#c99be0` | `#e6ecf5` | `#ff9a5e` | `#fbf2e0` | `#f2a7bd` | `#f2a7bd` |
| bloom 3 | `#e98aa3` | `#e66a5a` | `#bdf5ec` | `#cdb8ff` | `#ffe9a8` | `#f08a4b` | `#ffffff` | `#a8e6bb` |
| arch shadow | `#6f4a58` | `#7a4a46` | `#2c4a45` | `#4f5577` | `#6b3f36` | `#5a4256` | `#4f4a66` | `#5a5040` |

The plinth's four layers, each written as lit face / shaded face:

| Layer | Rose Bed | Orchard | Mushroom Glade | Moon Meadow | Lantern Walk | Koi Pond | Stone Bridge | Old Greenhouse |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `#c99a82` / `#8f6170` | `#d29a7c` / `#995e5c` | `#6f9688` / `#47685f` | `#a7add0` / `#6e7398` | `#c58e68` / `#8a5648` | `#c99c96` / `#8e6874` | `#a39cb8` / `#6c6688` | `#bfae8e` / `#857258` |
| 2 | `#a57a79` / `#74506a` | `#b07a6e` / `#7c4c56` | `#56786e` / `#38544d` | `#878daf` / `#585d82` | `#a06f58` / `#6f4440` | `#a37f84` / `#6f5268` | `#857e9c` / `#555070` | `#9a8b70` / `#68594a` |
| 3 | `#82606f` / `#5b4061` | `#8a5e64` / `#5f3f52` | `#425d57` / `#2c433f` | `#6c7193` / `#474b6c` | `#7d5650` / `#55363c` | `#80667a` / `#58435c` | `#6a6481` / `#433f5a` | `#7a6e5c` / `#51463e` |
| 4 | `#634a66` / `#463357` | `#6a4a5c` / `#48334a` | `#324744` / `#223432` | `#545877` / `#383b58` | `#5e4248` / `#402a36` | `#62506a` / `#43354f` | `#524d68` / `#353148` | `#5e5650` / `#3e3834` |

Contrast is checked the way `assets.md` asks: text on the scene always sits on a paper pill or
card, never straight on a world colour.

## 7. The eight worlds

Each world's island echoes its area's puzzles: the area's board shapes and its headline twist,
from `scripts/launch-plan.ts`.

| World | Twist it echoes | Palette in one line | Signature pieces | Hero piece (top terrace) |
| --- | --- | --- | --- | --- |
| Rose Bed | None: it teaches the basics | Dusk plum, pink roses | Raised rose beds, a rose gateway, lamps, the sleeping cat, a waterfall | The mushroom cottage, Pip's home |
| Orchard | Shaped gardens (L-shapes) | Golden peach, coral fruit | Fruit trees in rows (apples, pears, plums) walling a flat 11 x 11 square, three windmills in the corners, the well at the crossroads, a cider press, beehives | A big old fruit tree with a swing (chosen by Michael 2026-12-11 over a windmill, a cider barn and a giant peach cottage), on a low corner terrace. The walled orchard (`art/worlds/picks.ts`, Michael 2026-12-13) is built and plantable in the game; it replaced the L-shaped island of `art/orchard/` |
| Mushroom Glade | Mushrooms | Teal, glowing caps | Glowing mushrooms of every size, hollow-log doors. Its shape is a **fairy ring** (chosen by Michael 2026-12-13 from four in `art/worlds/`): flat and round, a ring of glowing water round the hero's islet | A giant glowing mushroom (options in `art/glade/hero/`) |
| Moon Meadow | Moonlit tiles | Silver-blue, white blooms | Moonstones, pale flowers, a still pond that holds the moon | A tall moonstone that catches the light |
| Lantern Walk | Lanterns | Warm amber | Lamp posts along winding paths, a lantern string | A lantern tower (to design) |
| Koi Pond | Rings, with moonlit tiles and mushrooms | Aqua and coral | A big joined pool with koi, lily pads, a fountain | A ring-shaped pond (to design) |
| Stone Bridge | Bridges, with lanterns and mushrooms | Slate lavender | Columns, arches in the walls, a stone arch bridge | A tall column pair, or a ruin arch |
| Old Greenhouse | Everything: all the shapes and twists | Dawn green, cream glass | Glasshouses, seedling beds, potted saplings | The old greenhouse itself |

"To design" marks a hero piece that hasn't been mocked yet. Each needs its own canvas board before
it's built.

## 8. Placement rules (the quality bar)

Rules 1 to 6 are checked by code in the prototype renderer, and must become a unit test when built
(section 9). The rest are checked by eye, on the clusters board and on each island before it ships.

1. **Doors open onto ground.**
   - A burrow door needs a grass or path tile in front of it: lower than the door's own tile, not
     a stair, not a pool or a bed. Never the void.
   - The wall must be at least 13 px tall (at 1× on a 40 px tile). Outer cliffs never have doors.
2. **Doors never sit side by side.** A door may not share a wall with another door on the next
   tile, or round the corner of the same tile. One of them becomes a window.
3. **Windows and arches need a wall at least 10 px tall.**
4. **Beds and pools join.** Neighbouring beds (or pools) at the same height are one bed (or pool),
   with one kerb (or rim) around the outside, and no seams inside.
5. **Water leaves only over a lip.** A waterfall starts at a gap in a pool's outer rim. It runs
   flush with the cliff and lands in a lower pool, or fades out past the plinth.
6. **Every wall is drawn to its full height.** Each face of a tile drops to its own neighbour's
   height. (Round 5 had a bug where a tile with an equal neighbour on one side lost its wall on the
   other, and seemed to float.)
7. **Every prop stands inside its own tile.**
   - Its base and shadow stay on the tile. Its shape may rise over the tiles behind it, as any tall
     thing does in isometric view, but never spill sideways onto a neighbour.
   - Hero pieces may span a 2 × 2 terrace, centred on it.
8. **Props don't hide each other.** No prop sits where a taller prop directly in front of it covers
   it: a lamp behind a tree, for example.
9. **Small props sit inside what holds them.** A frog or lily pad stays inside the water; plants
   stay inside the kerb.
10. **Nothing hangs over the void.** Only the plinth, waterfalls and bridges go past the island's
    edge.
11. **Paths make sense.** Stairs, gates and bridges have a path running into them, and a path
    always leads somewhere.
12. **Check in clusters.** Every new piece is shown on the clusters board: several in a row, round a
    corner, beside walls and other kinds. A piece is not done until it looks right there.
13. **Overhangs are held.** An overhang's slab is at least 6 px thick and its underside is no
    lower than ground level (0); the cell beneath it is open air, down through the plinth. It touches a tile at least as high as it is, standing on the ground or itself
    held. No stairs stand on one, and no door opens into the air under one.

## 9. Building it in the game

The build plan is `docs/plans/2026-12-11-island-home.md`. These constraints come from `CLAUDE.md`
and apply whatever the plan says:

- **Baked, not live.**
  - Tiles and props are drawn with 2D canvas and baked per size into sprites, the same way as
    `view/art/`. Never a live SVG filter on screen.
  - The planned-island blur is baked into that island's sprite once.
  - Only fireflies, smoke, water and characters move.
- **Draw order.**
  - Sort tiles by `i + j`, then `i`.
  - A prop draws after its own tile, keyed `i + j + 1 + sub`. That stops a bush from being hidden
    under the tile in front of it.
- **Colours from tokens.** Every value in section 6 becomes a theme token, read by name. A new
  world adds its tokens in `theme.css` and in `view/tokens.ts`.
- **Islands are data.**
  - Each island is a small layout file: grid size, the height and kind of each tile, wall
    features, props, the spots the player can plant, and where Pip hovers (by the hero).
  - An island may be bigger than the Rose Bed's 9 x 9: the home sizes its frame to it
    (`islandFrame`), and the Rose Bed keeps the main frame.
  - A unit test runs the placement rules (section 8, rules 1 to 6, plus "props inside their tile"
    by footprint) over every island, as `tests/levels.test.ts` does for levels.
  - Planted pieces in a save are untrusted: they're validated against the island's known spots
    and piece ids before use.
- **Budget.** Baked sprites per size count against the 8 MB bundle budget only if shipped as
  files. Drawing them at load, as the board does, costs only code.
- **Reduced motion.** Every animation has a still path that lands its final state.

### The home card's states

The card over the island (place, news, glow count, Chapters) is in one of these states
(`docs/plans/2026-12-12-ui-critique.md` B0):

| State | When | Shows |
| --- | --- | --- |
| Full | The home opens | Place, the news line (only when there is news), glow count, main button, Chapters |
| Collapsed | After the first pan or opened sheet, this visit | Place, glow count, main button, Chapters |
| Pill | The island nearest the centre isn't the current one | That island's name and where it stands ("Finish the Rose Bed to cross", "Every garden glows", "More to come"); replaces the banner |
| Map | Map view | Collapsed; the glow count and Chapters stay reachable |
| Hidden | The chapter list, or the chapter, island or ending card is up | Nothing |

- Returning home from Pill goes to Collapsed. A drag, a pinch, the wheel, the arrow keys, the island
  buttons, the map, Chapters, the journal, Settings and a plant spot all collapse the card; it is
  Full again the next time the home opens (`IslandHome.collapse`, `data-card` on the home).
- A change of state never moves the camera or pushes stones under the card. The island is fitted
  once, around the card as it opens, and the card hides with `visibility`, keeping its size.
- Collapse is instant under reduced motion, and each state keeps the card's spoken name.
- The news is one line: "A new island!", "Chapter 3 is glowing", "Every garden glows". There is no
  greeting; Pip speaks no words (Q11).
- Full and Hidden are built. Collapsed, Pill and Map come with B1.

**Chapter lanterns and Pip** (B7, B11). Each chapter stone is a pale stone lantern under a plum
roof (`kit.lantern`, `--ff-isle-stone`/`-roof` tokens), about 51 px to its peak, placed and hidden
like any standing piece. Its window is gold once the chapter glows, warm for the chapter in play
and plum ahead, and carries the chapter's number across the game. Pip hovers by the cottage door,
drawn flat from the painted Pip (`view/island/pip.ts`, `--ff-pip-*` tokens) about 25 px tall, and
answers in emotes, never words: a face, sometimes a raised arm, sometimes a symbol in a one-outline
paper bubble (heart, "!", moon, firefly). Emotes are decorative; the card carries every meaning.

The round 5 boards were drawn by a Python prototype renderer in the design session. It has the
geometry, the palettes, the kit and the placement checks. It can be added to the repo under `art/`
as a reference if wanted. The game's renderer will be a TypeScript port.

## 10. Open questions

1. **Palettes:** one dusk palette everywhere, or a palette per world inside one dusk
   (recommended)?
2. **Outline weight:** is round 5's weight right, or should it be closer to the ink version?
3. ~~**How the puzzle board fits**~~ Decided 2026-12-12: the board stays ink and wash in its
   world's colours (section 1).
4. **Friends:** which friend lives behind which island's burrow door, and what unlocks each? The
   Orchard's is a hedgehog that moves in when the island is finished (Michael, 2026-12-11).
5. **Hero pieces** still to design: the Orchard's tree (chosen; drawn in slice C of the Orchard plan), the Lantern Walk's tower, the Koi Pond's
   ring pond.
6. **Kit additions** to consider next: a rope bridge between terraces, a hollow log, stepping
   stones. The swing, well and windmill are drawn in the Orchard mock (`art/orchard/`), with a
   cider press, beehives, a scarecrow, an apple cart, a grape arbor, a picnic, a picket fence and
   bunting.
7. **More life on each island** (Michael, 2026-12-13, for later). He wants each island to feel alive:
   - **Pieces that move:** the windmills' sails turning, for example, and each island's own pieces
     doing the same.
   - **Animals:** small animals wandering the paths alongside the fireflies.
   - **Constraints:** everything stays small and slow (the Motion list in section 4), with a
     reduced-motion path. Moving pieces are drawn by the living scene rather than baked, as the
     waterfall, smoke and frog are today, and the scene still draws only while the page is visible.

## Adding a new world: checklist

- [ ] Pick the area's twist and board shapes in `scripts/launch-plan.ts`. The island echoes them.
- [ ] Write the world's palette (every token in section 6) and check it beside its neighbours in
      the chain: it should be recognisable, and still read as the same dusk.
- [ ] Name 3 to 5 signature pieces and one hero piece. Use kit pieces where possible; draw new
      pieces only for the world's identity.
- [ ] Mock the island on the design canvas, at phone size and in the chain.
- [ ] Put every new piece on the clusters board and check rules 1 to 12.
- [ ] List its burrow doors, its friend, and its plantable spots, and price them by
      `docs/design/world-economy.md`.
- [ ] Build: a layout file (with where Pip hovers, by the hero), tokens, sprites, and a test that
      runs the placement rules. An island bigger than 9 x 9 gets a wider frame by itself.
- [ ] Add it to the chain: a bridge from the previous island, and the mystery islet moves one
      place on.
