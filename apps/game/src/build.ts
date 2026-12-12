/**
 * The chapters this build plays, in order: the main path is these chapters of the launch pack.
 * One list for the game, its tests, the hint-economy ratchet and the difficulty report, so the
 * guardrails always check exactly what ships. Pure data with no imports: scripts and root tests
 * read it too.
 *
 * The Rose Bed (chapters 1 to 5, rectangles, no twists) and the Orchard (6 to 10, shaped gardens:
 * docs/plans/2026-12-11-orchard.md). The Mushroom Glade (11 to 15, the first twist: mushrooms; docs/plans/2026-12-12-mushroom-glade.md).
 */
export const PLAYED_CHAPTERS: readonly string[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13', 'c14', 'c15'];
