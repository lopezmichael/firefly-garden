# Island prototype (reference only)

The Python that drew the island boards on the design canvas (rounds 5 and 6). Nothing here is
built into the game; it is the target the TypeScript renderer (`apps/game/src/view/island/`) is
checked against, and the record of how the boards were drawn.

| File | What it is |
| --- | --- |
| `geo2.py` | The isometric kit: `Geo` (tiles, terraces, walls with doors, windows and arches, plinth, water, stairs) and `Props` (cottage, trees, domes, lamps, gate), plus the per-world palettes in `THEMES` |
| `whimsy.py` | The small pieces from round 6: lantern string, frog on a pad, lilies, snail |
| `render.py` | The Rose Bed alone, without the phone chrome: fully planted, or `--empty` for only the free pieces |

```sh
python3 art/island/render.py                         # art/island/out/rose-bed.svg (fully planted)
python3 art/island/render.py out/empty.svg --empty   # only the free pieces
```

Python 3, standard library only. Output goes to `art/island/out/` (ignored by git).

How it maps to the game:

- `render.py` draws the board as it was; `apps/game/src/state/island/rose-bed.ts` is the game's
  layout, which follows it with these differences:
  - no cone tree at (0, 0): it stood inside the cottage's 2 x 2 terrace, hidden behind it;
  - the cliff windows and arches are fixed walls, there before anything is planted (the board drew
    them only on the finished island);
  - the stairs are a spot (bought in chapter 4), so the unplanted island has none;
  - the front border's hedges at (6, 8) and (7, 8), a catalog spot the board left out;
  - the chapter stones, which the boards drew on the map.

  Change a spot's tiles in both. `apps/game/test/island.test.ts` checks the game's layout against
  the placement rules.
- The colours in `THEMES['rose']` are the `--ff-world-rose-*` tokens in `apps/game/src/theme.css`;
  the shared ones (cat, frog, glow, lanterns) are `--ff-isle-*`.
- Geometry and draw order follow `docs/design/garden-worlds.md`.
