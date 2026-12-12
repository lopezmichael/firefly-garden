# Board look mocks (reference only)

Two rounds of a look at open question 3 in `docs/design/garden-worlds.md`: should the puzzle board move
toward the island home's flat colour and soft outline? The board stays front-on at the tiles' high
three-quarter angle (never isometric). Nothing here is built into the game.

| File | What it is |
| --- | --- |
| `sheet.ts`, `index.html` | One garden (c11's first) mid-solve in five takes: A today, B today with the bush rebuilt like the mushroom, C flat blocks, D one lawn, E today's tiles on an island. Then the bush beside the mushroom in every state, and all five at 42 px |
| `takes.ts` | The pieces the game doesn't have: the rebuilt ink bush, the flat bush and mushroom, the flat block, the flat firefly |
| `round2.html`, `round2.ts` | Round 2, colour only: today's board with its shapes untouched and its tokens overridden per panel (B plum ink, C the Rose Bed, D the Mushroom Glade), with the number's contrast on the moss |
| `garden.ts` | The garden both rounds draw, mid-solve |
| `shoot.mjs` | Serves both pages with Vite and screenshots them |

```sh
node art/board-look/shoot.mjs   # out/board-look.png (round 1), out/round2.png (round 2)
```

The flat colours are mock values in `index.html` (`--mock-*`, the Rose Bed palette from
garden-worlds.md section 6, plus a night lawn and a lit lawn).
