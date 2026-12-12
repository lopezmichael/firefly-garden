# Island layouts with variety (reference only)

Every island so far tiers up to its hero in the back corner (the Rose Bed, the Orchard, the Glade's
stand-in). Michael asked for more variety on 2026-12-12. These sheets explore it with the game's own
island renderer. Nothing here is built into the game.

| File | What it is |
| --- | --- |
| `layouts.ts` | Four Glade layouts (fairy ring, sunken glade, forest floor, long island) and all eight worlds with a shape each; prints the placement rules' findings for each |
| `pieces.ts` | Stand-in heroes for the worlds not designed yet: moonstone, lantern tower, fountain, ruin arch, greenhouse, column |

```sh
node art/worlds/layouts.ts   # art/worlds/out/glade-layouts.png, eight-worlds.png
```

The five worlds without tokens yet take their palettes from `docs/design/garden-worlds.md` section 6,
read from its tables. The Glade's mushrooms are `art/glade/hero/heroes.ts`.
