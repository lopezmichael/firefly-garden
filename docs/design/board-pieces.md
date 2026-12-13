# Drawing a new board piece

How to design a new piece for the puzzle board (a twist like the mushroom, the pond, the lantern,
or anything a later chapter brings) so it sits with the pieces already there. Learned over four
rounds on the board mushroom with Michael, 2026-12-12 (`art/glade/board-mushroom/`, the Mushroom
Glade plan's decision 1). Read `assets.md` for the palette and asset list, and
`docs/references/rules.md` for what the piece does.

## The board's camera

The board is a tabletop seen from high up and a little in front. The tiles show it: each card
has its face and a thin front edge below it. Draw every new piece from that angle.

- **Tops are foreshortened**, to about 0.8 of their width (a round cap is an oval).
- **A sliver of what is underneath shows** below the front rim: a stem, the gills, a pot's lip.
  That sliver is what makes a piece stand up off the card instead of lying on it like a sticker.
- **Shadows fall straight down at the piece's foot**, a soft flat oval, like the firefly's. Not
  off to one side.
- **Nearer parts overlap farther ones**: draw back to front, by how low they sit on the card.

Don't draw a new piece from the front (a side view, like a picture of a mushroom). It sits oddly
beside the flat effects and the top-down firefly. Straight down (a pure plan view) reads well but
looks flat beside the bush. The tiles' own angle sits between them and matches both.

The existing pieces lean either way: the bush is mostly a front view, while the roses and the
firefly are top views. Those stay as they are; new pieces use the tiles' angle.

## Effects that show a rule lie flat on the board

Beams, the lit wash, the hint halo and a piece's counting area (the mushroom's spore plumes) are
things on the board's surface, not pictures standing on it.

- **They are an overlay**: above the tiles, below the clue layer (the number and its dots). An
  effect must never hide a number or a dot.
- **They may start on the piece itself.** The spore plumes rise off the mushroom's cap and cross
  into each side tile; starting at the tile's edge looked detached.
- **They mark exactly the cells the rule counts** (the mushroom: its four side tiles, never the
  diagonals). That's the lesson they teach, so nothing marks a cell the rule doesn't count.

## Natural, not mechanical

Particles in rows, beads with outlines and hard-edged wedges read as diagrams. What read as
natural on the mushroom:

- **Seeded scatter**, not rows or rings: a small seeded random source (mulberry32), seeded from
  the cell and direction, so a garden always looks the same.
- **Soft specks without outlines**, varied in size and brightness; a few brighter ones catch the
  light.
- **Density that falls off**: thick at the source, loosening and fading as it travels.
- **A faint mist** of overlapping soft radial puffs under the specks, so the specks read as one
  thing.
- **A slight curl**, as smoke has, not a straight line.

## States: change the piece in place

Every state reads by shape as well as colour (`assets.md`, Principles).

- **Happy**: the number turns gold, and the piece blooms where it stands (roses open; mushrooms
  get gold speckles and a puff of spores).
- **Too many**: the piece **wilts where it stands**, with the dashed warn border. The bush
  slumps; the mushroom's caps shrink, grey, crease and sag on their stems, and the moss turns
  olive. Moving parts out of the piece (caps tipping over, falling outward) was tried and didn't
  work: it reads as clutter or breakage, and it pushes parts toward the neighbouring cells.

## The number and dots

- **The number goes on the piece's biggest calm surface** (the bush's leaves, the mushroom's great
  cap), in Young Serif, as the bush's is. Decoration such as spots stays round the rim, clear of
  the number.
- **The dots sit on something dark** (moss, leaves), never on a pale stem where gold and paper
  rings vanish.

## Check it as it will be seen

- **At real size**: about 42 px a tile on a 320 px phone. Every mock row shows the piece enlarged
  and at real size, side by side. A busy piece that's charming enlarged is mush at 42 px.
- **On a board, in every state**, with a bush and fireflies beside it and some tiles lit. Check
  effects on a lit tile too: lilac spores nearly vanish into the gold wash.
- **Against the bush** for scale and weight.

## How to run the design rounds

1. **Mock first**, in `art/<world>/`, drawn with the game's own code (`view/art/`, the tiles, the
   bush and the firefly) and served by Vite, screenshot by Playwright (`art/glade/board-mushroom/`
   is the template). Mock colours are `--mock-*` in the sheet's page until the pick is ported to
   `--ff-*` tokens.
2. **Two or three takes a round**, each in every state, plus the effect's options on a board.
   Keep earlier rounds on the sheet for comparison.
3. **Record each pick** in the world's plan the same day, with what didn't work and why.
4. **Port the pick** into `view/art/pieces.ts` with real tokens (contrast-checked where the number
   sits), baked per size, with a reduced-motion path for every state change.
