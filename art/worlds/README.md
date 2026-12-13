# Island layouts with variety (reference only)

Every island so far tiers up to its hero in the back corner (the Rose Bed, the Orchard, the Glade's
stand-in). Michael asked for more variety on 2026-12-12. These sheets explore it with the game's own
island renderer. Nothing here is built into the game.

| File | What it is |
| --- | --- |
| `layouts.ts` | Four Glade layouts (fairy ring, sunken glade, forest floor, long island) and all eight worlds with a shape each; prints the placement rules' findings for each |
| `more.ts` | The Rose Bed (rose window, walled garden) and the Orchard (flat L, two lobes) reshaped beside them as built; eight new worlds with a shape each (spiral, archipelago, maze, honeycomb, horseshoe, two lobes, cliff stack, cross) and mock palettes |
| `common.ts` | Shared by both: colours, the island builder (auto planters and chapter stones), drawing, the rule check, the sheet page |
| `pieces.ts` | Stand-in heroes for the worlds not designed yet: moonstone, lantern tower, fountain, ruin arch, greenhouse, column, shell house, lotus, sundial, giant hive, lighthouse, rainbow, prism |

```sh
node art/worlds/layouts.ts   # art/worlds/out/glade-layouts.png, eight-worlds.png
node art/worlds/more.ts      # art/worlds/out/reshape.png, new-worlds.png
```

The five worlds without tokens yet take their palettes from `docs/design/garden-worlds.md` section 6,
read from its tables. The Glade's mushrooms are `art/glade/hero/heroes.ts`.

The Crystal Grotto (an island pierced by an arch) and the Great Stump (growth rings) were ideas too, but
the renderer draws no overhangs, so they are not mocked. Findings left on `more.ts` come from stand-in
heroes checked as a cottage, and the mock's waterfall planted as a spot.
