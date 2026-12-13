# The board in each world's colours

Michael's pick (2026-12-12, after two mock rounds in `art/board-look/`): keep the board's shapes and
its ink and wash, and move its colours to the island home's. The Rose Bed's colours are the base, and
each world tints its own gardens (round 2, takes C and D). This settles open question 3 in
`docs/design/garden-worlds.md`.

Round 1 (flat blocks, one lawn, the board on an island) lost the lit paper tile, the game's main
reward, so it was set aside.

## What changes

- **Only the board and the scene behind it.** The tinted tokens are the board's own: the ink line
  (`sumi`), the dark card (`dusk`, its edge and wash), the lit card's edge and pooled gold, the paper
  under the light, the moss and its wilt, the roses, the night and the hills of the play screen's
  scene. The chrome (status card, buttons, sheets) keeps the root tokens.
- **The firefly's gold never changes**, nor the glow, the warn colour or the X mark: the light and
  the game's states read the same everywhere.
- **Where the tints live:** theme.css, one block per world, `[data-board-world='<world>']`, holding
  exactly the tinted tokens (`BOARD_TINT_TOKENS` in `view/tokens.ts`). The board reads a world's
  palette from a hidden probe element (`readBoardPalette`).
- **Which world a garden is in:** its chapter's area (`boardWorldOf`, in `view/tokens.ts`). Areas with no tint of their
  own yet use the Rose Bed's.

## Slices

- [x] Michael: pick the direction (Rose Bed colours, tinted per world)
- [x] Tokens: the three world blocks (Rose Bed, Orchard, Mushroom Glade) from garden-worlds.md section
  6; the theme test parses `:root` and the world blocks apart and checks each block tints exactly
  `BOARD_TINT_TOKENS`; the contrast ratchet checks the board pairs in every world
- [x] The board and the scene read the garden's world when a garden opens (`setLevel` takes the
  palette; the texture cache is dropped after the old views are gone; the screen redraws its scene)
- [x] Evidence: a garden from each world at 360 px in one session (the palette swaps both ways),
  reduced motion, e2e; docs (assets.md, garden-worlds.md question 3, CHANGELOG, ARCHITECTURE,
  ROADMAP); reviews
- The Orchard's first tints read too close to the Rose Bed's violet; its cards and night moved to
  plum wine, from the warm end of its sky.
