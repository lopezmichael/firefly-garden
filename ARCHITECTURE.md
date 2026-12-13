# Architecture

One codebase: a pure TypeScript core, one Vite game app, and one adapter per
platform. Switching from a web portal to iOS means writing a new adapter, not
touching game code.

```mermaid
flowchart LR
  subgraph core["packages/core · pure TS, no DOM"]
    rules[Rules engine]
    exact[Exact solver<br/>uniqueness]
    grader[Technique grader]
    gen[Level generator]
  end
  core --> script["scripts/generate-levels<br/>offline"] --> packs["levels/ JSON packs<br/>bundled into the build"]
  core -- "rules, hints, validation" --> game
  packs --> game
  subgraph game["apps/game · Vite + TS"]
    renderer["Board renderer<br/>PixiJS (Phase 2)"]
    ui["UI and audio"]
    state["Game state<br/>progress, coins, settings"]
    adapter["Platform adapter<br/>ads, saves, purchases"]
  end
  adapter --> poki[Poki SDK]
  adapter --> crazy[CrazyGames SDK]
  adapter --> playgama[Playgama Bridge]
  adapter --> ios["iOS / Android via Capacitor"]
```

The core feeds both the offline level script and the game itself, so hints and
validation always match how levels were built. Everything below the adapter
line is swappable.

## packages/core

| Module | Role |
| --- | --- |
| `types.ts` | The on-disk `Level` format (see `docs/references/rules.md`) |
| `level.ts` | `parseLevel` (untrusted JSON → `Level`, all problems reported at once) and `validateLevel` |
| `board.ts` | `buildBoard`: compiles a `Level` into a `Board` with precomputed rays (what each tile sees) and bush neighborhoods |
| `rules.ts` | `evaluate`: lit tiles, conflicts, bush states, solved. `canPlace` (refuses lanterns and locked hint cells). For teaching: `conflictPairs` (which two fireflies see each other, nearest neighbours), `lightCounts` and `crossings` (tiles where a row beam and a column beam meet, which is allowed) |
| `solver.ts` | `solve` / `isUnique`: exact search with propagation, stops at a solution limit |
| `transform.ts` | The 8 rotations/mirrors, so one stored orientation serves portrait and landscape; `canonicalKey` spots disguised duplicates |
| `grader.ts` | Human-style technique solver: one deduction at a time, simplest first, records the trace (tier, width, reason); can start from a position. `gradeLevel` grades a shipped level as players see it (firefly count known); every difficulty decision goes through it |
| `hints.ts` | `hint`: from the player's position (count known, the hint's own X marks as known-empty tiles, never the player's), removes a wrong firefly, crosses out everything it can rule out now (`cross`: `emptyOnly` grading, up to `hintCap` tiles by board size, never harder than the garden's tier, split into `parts` by reason) or, when nothing can be ruled out, rings what the next firefly step is about (`point`); never places a firefly. One-line reasons per technique (`RULE_OUT_REASONS`, `HINT_REASONS`), worded for the piece they ring (a mushroom says "side tiles"; each point and cross part carries its `pieces`, which the status card reads: `piecesOf`, `pointReason`, `crossPart`); `hintCell` and `hintStep` map a hint to the full trace for analytics |
| `difficulty.ts` | Features, score, tier and estimated solve time from a trace; all weights in `DIFFICULTY_CONFIG` |
| `rng.ts` | Seeded PRNG so every generated level can be regenerated from its spec |
| `shapes.ts` | Garden masks: rectangle, ring, L, bridge, crescent |
| `generator.ts` | Spec → unique, graded level (scatter, hidden answer, derive clues, repair, clue removal, grade; count-aware via `gradeLevel`) |
| `ramp.ts` | Picks levels for each chapter, orders them as a sawtooth, swaps in a teaching level where each new tier first appears, and places that debut early in the chapter with practice alternating with easier levels |
| `policy.ts` | Next-level policy: main path by default, one detour (warm-up after a break; breather after a quit, a long solve or repeated hints) from a reserve pool, never two in a row |
| `events.ts` | Analytics event schema and `validateEvent`; what Phase 2 logs and Phase 4 refits from (`docs/references/analytics.md`) |
| `players.ts` | Simulated players (four kinds of portal player) walking grader traces (`simSteps`) with skill, learning, patience, hints and churn; a hint crosses out the open empty steps up to the level's cap and tier (it may re-find what the player already knew) or points; hints are free up to `freeHints` a garden, then saved or from a video; the shipped economy (`PLAYER_CONFIG`; coins never buy hints) |
| `building.ts` | The building economy's simulation: players earn day by day from every coin source and buy an island's catalog, for the economy targets (first piece in three gardens, about half finishing an island on time, no pile-up); habits in `PLAYER_CONFIG.building` |

Rules of the package: no DOM, no Node APIs, no dependencies, relative imports
only (enforced by `tests/ratchets.test.ts` and its tsconfig). Everything is
deterministic so the generator can be seeded.

### How the exact solver works

State per path cell is undecided / firefly / empty. Placing a firefly lights
its row and column and marks every cell it sees as empty (two fireflies may
not see each other). Propagation repeats until stable:

- a numbered bush with all its fireflies → its other neighbors are empty
- a bush that needs every open neighbor → fill them
- a dark tile with exactly one cell left that could light it → place there

Then it branches on the dark tile with the fewest candidates. Branch *k* means
"candidate *k* is the first in order to hold a firefly", so branches are
disjoint and the solution count is exact. Correctness is cross-checked against
a naive enumerator on 300 random boards with every twist
(`packages/core/test/solver.test.ts`).

## apps/game

Plain DOM for the screens, PixiJS for the board, one controller between them.
The look is ink and wash (`docs/design/assets.md`, plan `docs/plans/2026-11-12-ink-wash-theme.md`)
over the Phase 2 baseline's structure (`docs/design/phase-2/`).

Which chapters a build plays is one list, `PLAYED_CHAPTERS` in `src/build.ts` (data, no imports).
The game, its tests, the hint-economy ratchet and the difficulty report all read it, so the
guardrails check exactly the main path that ships.

| Folder | Holds | May import |
| --- | --- | --- |
| `src/state/` | Level catalog: the main path, reserve and daily packs (`catalog.ts`), one play with taps (fireflies) and holds (the player's own X), undo, reset, hints and their locked X marks, and active time (`play.ts`), coins (they will plant the island) and the bank of hints saved from videos (`wallet.ts`), progress and the next-level policy (`session.ts`), status-card wording (`status.ts`), saved progress and its validation (`save.ts`), the local analytics log (`events.ts`), sound cues from a change of position (`cues.ts`), one-time tips, conflict words and which mushrooms show their counting glow (`teach.ts`), cell words for screen readers (`describe.ts`), which solve finishes a chapter and its card's totals (`chapters.ts`), the garden code that carries progress between devices (`gardenCode.ts`; the deflate itself is injected), the journal's pages and garden sketches (`journal.ts`), difficulty labels from a garden's tier (`difficulty.ts`), what the home screen says and where its button goes (`home.ts`), calendar days for the return coins: the welcome-back gift and which daily garden plays on a day (`days.ts`), the islands as data, their placement rules and the planting catalog (`island/`: `types.ts`, `rose-bed.ts`, `orchard.ts` (built with the shared builders in `build.ts`), `glade.ts` (the Mushroom Glade's stand-in until its design), the chain and its bridges in `chain.ts`, `rules.ts`, `catalog.ts`, the plantable islands with their catalogs (`homes.ts`), and what the player has planted on each, read as untrusted, with which spots are open (`planted.ts`)) | `@firefly/core` only, no browser globals (ratchet) |
| `src/view/` | Pure layout math: bands, board fit, orientation, display ↔ canonical cells, keyboard focus steps and the key map, hills placement (`layout.ts`); the PixiJS board (`board.ts`: tiles, fireflies, conflict beams, and the solve's celebration); colour token names (`tokens.ts`) read into a palette (`theme.ts`); each world's board tints (`BOARD_TINT_TOKENS`, `boardWorldOf`) read from a hidden probe (`readBoardPalette`), so a garden and the scene behind it wear its world's colours | `state/`, `pixi.js` |
| `src/view/art/` | The ink and wash art, drawn with 2D canvas, no live filters: seeded noise (`noise.ts`, pure), the texture kit (`textures.ts`: grain, fibre, wash edges, the chrome's paper), board pieces, fireflies and the X mark (`pieces.ts`), the mushroom twist's cluster, spore puffs and counting plume (`mushroom.ts`), their placement, motion and celebration timing (`geometry.ts`, pure: `CELEBRATION`), the scenery (`scenery.ts`) | `view/` |
| `src/view/island/` | The island home's drawing: island shapes as SVG paths with token colours (`paint.ts`, pure, `toSvg` for tests), the ground, including overhangs (a tile with open air under it), and the kit's pieces, the chapter lanterns among them (`geo.ts`, `props.ts`, ports of `art/island/`), Pip and Pip's emote bubbles (`pip.ts`, pure), an island in draw order and a newly planted piece on its own (`island.ts`), a look alone for the plant sheet's cards (`thumb.ts`, pure), the rest of the chain as baked bodies, its bridges built plank by plank and the world flight's path (`chain.ts`, pure), placement on screen and the fireflies' places (`fit.ts`, pure), the camera's pan and zoom (`camera.ts`, pure), painting and baking with Path2D (`bake.ts`) and the living 2D canvas scene, which bakes Pip per face and runs Pip's emote clock (`scene.ts`) | `view/`, `state/` |
| `src/ui/` | The play screen's DOM (`screen.ts`, `game.css`) including the lantern jar and the scenery layer, the icon set (`icons.ts`), the hint and settings sheets (`sheets.ts`, including the garden code), the browser's deflate for the garden code (`deflate.ts`), the level-complete card (`complete.ts`, tap to continue), the chapter and ending card (`chapter.ts`), the garden journal (`journal.ts`), the island home, which is also the garden map, with its spot buttons and the landing (`island.ts`), the plant sheet (`plantSheet.ts`), page-level flights (`flight.ts`: jar to tile, and released fireflies to the progress track) and the controller (`app.ts`, which also runs the two-tap chapter sequence) | `state/`, `view/`, `platform/` |
| `src/audio/` | Web Audio synth (`engine.ts`: ten designed voices and a generated reverb, no audio files; no context before the first gesture; suspended while muted) and the mute rules (`gate.ts`: setting, hidden tab, ad) | nothing game-specific |
| `src/platform/` | The `Platform` interface and adapters; the only door to SDKs (ratchet) | |

- **Layout follows the screen's shape** (`bandFor`): tall (phones in portrait), square
  (iPhone Duo, tablets), wide (landscape, desktop). The board picks its rotation when a level
  starts and keeps it through a resize or fold unless cells would drop under 44 px.
- **The board draws, the state decides.** `BoardView.render` takes a `BoardState` (evaluation, hint X marks and the player's own, drawn alike,
  locked cells, hint outlines) and reports taps as canonical cell indices, so rotation never
  reaches game state, saves or events.
- **Saved progress is untrusted.** One versioned document (`state/save.ts`) under one key, read
  through `parseSave`, which validates field by field and never throws; the game writes the
  validated copy straight back. Cells are stored as canonical `[row, col]`.
- **Colors live only in `src/theme.css`.** The board reads every colour token by its own name
  through `readPalette` (`--ff-gold-pool` is `pal.goldPool`); a ratchet rejects color literals
  anywhere else in `apps/game/src`, and another holds the contrast of the pairs that carry text.
- **Art is baked, never filtered live.** Textures and pieces are drawn once per cell size into
  the board's texture cache (pruned on resize); the scenery is one canvas behind the DOM,
  redrawn only when the layout changes; the chrome's paper is one tile baked at startup.
- **The island home is drawn in code and baked per size** (`view/island/`): the island becomes a
  list of shapes (SVG path strings, colours as token names), painted once per size into an
  offscreen canvas with Path2D. Each frame copies it and paints only what moves (smoke, water,
  lanterns, the frog, fireflies, Pip). It is 2D canvas, not Pixi, so it never adds a second WebGL
  context beside the board. `scripts/island-compare.ts` renders it beside the prototype
  (`art/island/render.py`) and reports the pixel difference. Plan:
  `docs/plans/2026-12-11-island-home.md`.
- **The home's camera is a pan and a zoom** (`view/island/camera.ts`, pure): zoom runs from the
  fitted island (1) out to the whole chain, and keeps the frame point under the cursor, the
  fingers or the middle still. While a pinch, a ctrl-scroll or a zoom glide moves, the scene
  draws its bakes scaled (`place(at, { live: true })`) and rebakes once it settles; a planned
  island's blur, the costliest bake, is kept through a zoom out and scaled down instead.
- **Every launch opens on the island home, and leaving a board goes back to it.** Continue runs
  what launch used to: back into the board left waiting or saved unfinished, otherwise the next
  garden; it is disabled when every garden glows. A chapter finished since the island last showed
  it flies its firefly from its stone to the next as the island opens (once: `mapSeen`).
  The island it shows is the area in play (`areaInPlay`, `state/mapProgress.ts`): the next
  chapter's, or the area just finished until its world flight on has played (`worldsSeen`, saved
  as it starts; an island's last chapter card plays it, and so does the next home open for a save
  that has none). Any chain island can be
  the main bake: `chainFrame(n)` puts island n at the origin of its own frame (`islandFrame`, widened for an island
  bigger than the Rose Bed; `islandContent` places it on screen), and islands lower in the
  chain are drawn over it (`front` bodies). The whole-chain view fits each island's own box (`chainFit`), and a tap picks the island drawn under it by its tiles (`chainTapTarget`). Everything under it is inert while it is open, except the chapter card, the journal and the sheets.
- **Back steps back inside the game.** Once past the island home, `app.ts` holds one history
  entry; a popstate closes the open sheet, plant sheet or journal, or takes a garden to the island
  home, then re-arms the guard. The island home holds none (only a sheet, the journal or a chapter
  card over it does), so back there leaves. A replay (reason `replay`, the journal's pressed
  gardens) never reaches the play history, the wallet or the chapter moment.
- **Motion is optional.** Every moment (flights, the light spreading, roses, the bloom, the island's
  fireflies and stone flight) is skipped under reduced motion with the state change kept; the
  board's moments run on one tween list (`board.ts`), CSS ones are ratchet-checked.
- `src/platform/local.ts`: development adapter (no ads, localStorage saves). `src/platform/test.ts`:
  scriptable adapter for the browser smoke test (rewarded ads that complete or cancel on cue), built
  only with `vite build --mode e2e`, together with the `window.__ff` hooks (`GameApp.e2eHooks`);
  the mode is a build-time constant, so production bundles carry neither.
- **The board draws only while something moves.** A still board (every board in reduced motion,
  an empty one otherwise) draws once per change and stops its ticker (moments on the tween list keep it running until they land); the browser smoke test
  holds this.
- **Taps and holds:** a tap places or lifts a firefly; a hold (`HOLD_MS` in `board.ts`), right-click
  or the X key marks the player's own X, and dragging after a hold paints more.
- **Keyboard:** arrows move a focus ring in screen space (rotation-aware), space or enter places
  or lifts a firefly on the focused tile, X marks it, Z undoes, H asks for a hint; the board announces the focused cell to screen
  readers.
- **Browser smoke test:** `apps/game/e2e/` (Playwright, its own CI job) plays the e2e build: a
  solve by real taps, a hint crossing tiles out and a pointing one, a player cycling a tile, a cancelled and a finished ad, reload, rotation and fold, keyboard,
  sound muting, the status card's height at 320 and 360 px for every message, idle frames.
- **Hosting:** Vercel (team Lopez Studio, project `firefly-garden`) builds from the repo root
  (`vercel.json`: `npm ci`, `npm run build`, output `apps/game/dist`). Production deploys from
  `main` (each `develop` → `main` release); `develop` is the testing build at its branch link;
  every pull request gets its own preview. Headers: a
  strict content security policy (no eval, no outside origins; Pixi runs through
  `pixi.js/unsafe-eval`, its eval-free path), no indexing, long cache for hashed assets.

## Data flow (target)

1. `scripts/generate-levels.ts` runs the launch plan (`scripts/launch-plan.ts`): it builds,
   grades and orders each chapter into `levels/launch.json`, fills `levels/reserve.json` and
   `levels/daily.json` (one garden a day, from its own seeds), and
   writes the report tables to `reports/`.
2. CI re-validates every pack with the exact solver.
3. The game bundles the packs, rotates each level to fit the screen, and uses `evaluate` for play and `hint` (the grader from the current position) for hints.
4. Progress goes through `Platform.save/load` and is validated on the way back in.
