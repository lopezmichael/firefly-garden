# Island layouts with variety (reference only)

Every island so far tiers up to its hero in the back corner (the Rose Bed, the Orchard, the Glade's
stand-in). Michael asked for more variety on 2026-12-12. These sheets explore it with the game's own
island renderer. Nothing here is built into the game.

| File | What it is |
| --- | --- |
| `layouts.ts` | Four Glade layouts (fairy ring, sunken glade, forest floor, long island) and all eight worlds with a shape each; prints the placement rules' findings for each |
| `more.ts` | The Rose Bed (rose window, walled garden) and the Orchard (flat L, two lobes) reshaped beside them as built; eight new worlds with a shape each (spiral, archipelago, maze, honeycomb, horseshoe, two lobes, cliff stack, cross) and mock palettes |
| `picks.ts` | Michael's picks (2026-12-13): the Orchard as a walled orchard with many more trees, and the two worlds that needed overhangs, the Crystal Grotto (an arch over a chasm) and the Great Stump (growth rings, shelf fungus ledges) |
| `common.ts` | Shared by both: colours, the island builder (auto planters and chapter stones), drawing, the rule check, the sheet page |
| `pieces.ts` | Stand-in heroes for the worlds not designed yet: moonstone, lantern tower, fountain, ruin arch, greenhouse, column, shell house, lotus, sundial, giant hive, lighthouse (no longer used), boat house, rainbow, prism, crystals, geode, heart sapling |

```sh
node art/worlds/layouts.ts   # art/worlds/out/glade-layouts.png, eight-worlds.png
node art/worlds/more.ts      # art/worlds/out/reshape.png, new-worlds.png
node art/worlds/picks.ts     # art/worlds/out/picks.png
```

The five worlds without tokens yet take their palettes from `docs/design/garden-worlds.md` section 6,
read from its tables. The Glade's mushrooms are `art/glade/hero/heroes.ts`.

Michael's picks from these sheets (2026-12-13): the Rose Bed stays as built; the Orchard takes the
walled-garden shape with many more trees; every new world is kept except the archipelago (Lily Isles), now off the sheet; the cove's lighthouse became an upturned-boat cottage on the left horn. The Orchard's hedge line became trees.
The Crystal Grotto and the Great Stump needed overhangs, which the renderer now draws (`picks.ts`). Findings left on `more.ts` come from stand-in
heroes checked as a cottage, and the mock's waterfall planted as a spot.
