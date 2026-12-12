# Roadmap

Six phases, each closed by a gate that has to pass before the next starts.
Phase 1 is the real risk check: it proves the eight-neighbor rule makes good
puzzles at scale before any art or SDK work. Each phase gets a
`docs/plans/` file with checkboxes when it starts.

| Phase | Work | Gate | Status |
| --- | --- | --- | --- |
| **0 · Foundation** | Repo, CLAUDE.md, CI (typecheck, tests, build), review workflow. Core rules engine and exact solver, with unit tests | The solver finds every solution of the mockup gardens, matches an independent count, flags them non-unique, and confirms a set of known-unique boards | Done ([plan](docs/plans/2026-11-12-phase-0-foundation.md)) |
| **1 · Generator spike** | Generator, clue removal, technique grader. Difficulty model across mechanics. Engagement model and ramp builder. First 200 graded levels, 4x4 to 10x10 | 8x8 and larger boards still need T3 or T4 deductions under the eight-neighbor rule | Done; gate passed, launch pack generated ([plan](docs/plans/2026-11-12-phase-1-generator-spike.md)) |
| **2 · Playable web build** | Port the mockup to the real renderer with the full juice list. The Rose Bed (chapters 1 to 5; widened from 1 to 3 on 2026-11-28), coins, hints from the solver, local save | Friends play 20+ levels without being asked | In progress: the ink and wash look, keyboard, sound plumbing and the browser smoke test are released (#9); the solve celebration is reworked ([plan](docs/plans/2026-11-27-solve-celebration.md)) tap to continue and the chapter transition are in ([plan](docs/plans/2026-11-13-flow-and-transitions.md), A and B). Section C (the smaller moments) is in too. Sound is designed and in. The chapter bonus doubler, seals on the map, the garden code (move a garden between devices), the garden journal and difficulty labels are in. The whole Rose Bed plays (chapters 4 and 5 added: 50 gardens), and the Orchard's shaped gardens follow it (chapters 6 to 10: 100 gardens; slice A of the [Orchard plan](docs/plans/2026-12-11-orchard.md)): finishing the Rose Bed plays the world flight to its island. Planting the Orchard is in too (slice C: 23 spots, priced for two islands, saved per island). The Mushroom Glade (chapters 11 to 15, the first twist) is under way ([plan](docs/plans/2026-12-12-mushroom-glade.md)): the board mushroom is drawn (slice A1), its four side tiles glow on its first garden and in hint reasons (A2), and hints and the status card say "mushroom" and "side tiles" (A3). The board now wears each world's colours ([plan](docs/plans/2026-12-12-board-colours.md)). Hints that cross tiles out and the player's own X marks are in. The island home replaces the home screen and the map, with the chain of islands above it (panning, the Orchard, the world flight that builds the bridge; slices 1 and 2 of the [build plan](docs/plans/2026-12-11-island-home.md); [spec](docs/design/garden-worlds.md)). The coins that build it are coming in ([proposal](docs/plans/2026-12-11-building-economy.md)): pay by difficulty, the leaf, the doublers, the welcome-back gift and a first daily garden ([spec](docs/plans/2026-12-11-return-coins.md)) are in, and so is planting the island with them (slice 4). Next: real-device checks, then the friends playtest |
| **3 · Portal launch** | Pitch Poki, or ship to CrazyGames and Playgama together. Portal SDK adapters, ad pacing, analytics events | Passes a Web Fit Test or reaches CrazyGames Full Launch | |
| **4 · Grow** | Twist chapters, the daily puzzle's streak and calendar (a first daily garden shipped in Phase 2), painted art pass. Retune the ramp from solve time, hint and quit data | Day-1 return and session length hold steady | |
| **5 · iOS and Android** | Capacitor shell, AdMob, remove-ads purchase. App Store and Play Store release | | |

**Gate 0 was reworded on 2026-11-12.** The original read "the solver confirms
the three mockup gardens each have exactly one solution". The mockups were
drawn for look and feel and none is unique (9, 40, 2 and 289 solutions), so
the gate now checks that the solver counts them correctly and confirms
repaired, known-unique versions instead.
