# The Mushroom Glade mocks (reference only)

Mocks for the Mushroom Glade plan (`docs/plans/2026-12-12-mushroom-glade.md`). Nothing here is built
into the game: slice A1 ports the picked board mushroom into `apps/game/src/view/art/pieces.ts`
with real `--ff-mushroom-*` tokens.

| File | What it is |
| --- | --- |
| `board-mushroom/mushroom.ts` | Round 1, front facing: the spec's cluster and one great cap, their three states, and three counting-glow takes, in the board's 84-unit tile space |
| `board-mushroom/overhead.ts` | Round 2, straight down: the cluster (take C) and the compass (take D); round 3, the same at the tiles' angle (`view: 'tilt'`) |
| `board-mushroom/sheet.ts`, `index.html` | The options sheet, drawn on the game's own tiles, bush and firefly |
| `board-mushroom/shoot.mjs` | Serves the sheet with Vite and screenshots it |
| `hero/heroes.ts` | Slice B1: four hero takes (the great glow-cap, a ring of giants, the cap over a hollow log, the shelf stump), in the island kit's manner |
| `hero/sheet.ts` | Draws each on the Glade's terrace with the island renderer and screenshots the options sheet |

```sh
node art/glade/board-mushroom/shoot.mjs   # art/glade/board-mushroom/out/board-mushroom.png
node art/glade/hero/sheet.ts               # art/glade/hero/out/glade-heroes.png
```

The mushroom colours are mock values in `index.html` (`--mock-*`, from assets.md's fungus row).

The hero's cap, gill and bark colours are mock values in `hero/sheet.ts` (`mock-*`), and its teal glow is a gradient the sheet adds; slice C makes them tokens.
