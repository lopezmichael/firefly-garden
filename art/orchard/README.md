# The Orchard mock (reference only)

The whole Orchard island as Michael approved it on 2026-12-11 (plan slice B2 and B3,
`docs/plans/2026-12-11-orchard.md`). It is drawn by the game's own island renderer. The pieces the
kit doesn't have yet are drawn alongside it. Nothing here is built into the game; slice C ports it.

| File | What it is |
| --- | --- |
| `mock.ts` | The layout as island data (tiles, faces, spots and their looks), the draft catalog, and checks: the totals, `requires` and the placement rules |
| `pieces.ts` | The new pieces: hero tree with swing, well, windmill, cider press, beehives, scarecrow, apple cart, grape arbor, picnic, picket fence, bunting, hedgehog |
| `draw.ts` | A copy of `view/island/island.ts` that can also draw those pieces |
| `sheet.mjs` | The board Michael approved: four views and the catalog |

```sh
node art/orchard/mock.ts      # art/orchard/out/pages.json, quick.png
node art/orchard/sheet.mjs    # art/orchard/out/orchard-b2.png
```

Plums and grapes use a mock colour (`mock-plum`, `#9a5c9a`); slice C adds it as a world token.

The game's Orchard (`apps/game/src/state/island/orchard.ts`) differs from this mock in four small
moves the placement rules asked for, and its fruit trees vary in crown and fruit. See the Orchard
plan, slice C.
