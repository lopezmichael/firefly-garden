# Board look mocks (reference only)

Round 1 of a look at open question 3 in `docs/design/garden-worlds.md`: should the puzzle board move
toward the island home's flat colour and soft outline? The board stays front-on at the tiles' high
three-quarter angle (never isometric). Nothing here is built into the game.

| File | What it is |
| --- | --- |
| `sheet.ts`, `index.html` | One garden (c11's first) mid-solve in five takes: A today, B today with the bush rebuilt like the mushroom, C flat blocks, D one lawn, E today's tiles on an island. Then the bush beside the mushroom in every state, and all five at 42 px |
| `takes.ts` | The pieces the game doesn't have: the rebuilt ink bush, the flat bush and mushroom, the flat block, the flat firefly |
| `shoot.mjs` | Serves the sheet with Vite and screenshots it |

```sh
node art/board-look/shoot.mjs   # art/board-look/out/board-look.png
```

The flat colours are mock values in `index.html` (`--mock-*`, the Rose Bed palette from
garden-worlds.md section 6, plus a night lawn and a lit lawn).
