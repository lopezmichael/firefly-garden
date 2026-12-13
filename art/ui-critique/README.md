# UI critique mocks (reference only)

The takes for the questions in `docs/plans/2026-12-12-ui-critique.md` that Michael picks from mocks.
Nothing here ships.

| File | What it is |
| --- | --- |
| `islands.ts` | The Rose Bed in full bloom, and bare with and without its flat Pip (Q4, Q10), with the cottage's cap in three shades (Q8), with the chapter stones as lanterns in three colourways (B7, and their numbers' places as JSON), and Pip's emotes close up and at the game's size (B11), drawn as SVG by the game's island renderer |
| `pip-flat.ts` | The painted Pip (`pip/`) redrawn flat in the island's style, with its faces, for B11 |
| `live.capture.ts`, `playwright.config.ts` | Takes on the live e2e build, with CSS and words changed in the page: Q2 the settings segments, Q3 the running number, E7 the Plant button |
| `index.html`, `sheet.ts` | One sheet per question: Q2, Q3, Q4 (wordmarks and the intro's two ends), Q6 (round 3 of the board look: lit tiles, the slab), Q8 (one red), Q10 (the home card with Pip on show), B7 (chapter stones), B11 (Pip's emotes) |
| `pip/` | The original Pip, painted for the home of 28 Nov (`lib.js` and `pip.js` from commit 61df30d, unchanged); `render.mjs` writes `out/pip-<expression>.png` for Q10 |
| `shoot.mjs` | Runs all three and writes `out/sheet-*.png` |

```sh
node art/ui-critique/shoot.mjs             # everything (builds the e2e game first)
node art/ui-critique/shoot.mjs --no-live   # the sheets only, reusing out/'s live takes
```

Q6 reuses the round-2 garden from `art/board-look/garden.ts`; its "today" panel is
`npm run screens`' shot 13, so run that first.

Since B7 landed (2026-12-13) the game's kit draws the lanterns itself and has no `stone` prop, so
`islands.ts`'s B7 takes (which patch `Kit.prototype.stone`) are a record of the picking rounds: re-run,
every take shows the landed lantern. The sheets in `out/` are what Michael chose from.
