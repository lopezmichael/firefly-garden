/**
 * The names of the color tokens in theme.css, in one pure module (no DOM) so
 * tests can check them against the stylesheet. The board reads each as
 * `pal.<camelCase>` (`--ff-gold-pool` → `pal.goldPool`).
 */

export const COLOR_TOKENS = [
  'night', 'night-deep', 'hill-dusk', 'hill-ink', 'hill-dots',
  'paper', 'paper-quiet', 'paper-dim', 'paper-track', 'paper-handle', 'paper-rule', 'paper-warm', 'paper-grain',
  'sumi', 'sumi-soft', 'sumi-quiet',
  'seal', 'on-seal', 'seal-ink',
  'dusk', 'dusk-edge', 'dusk-wash', 'dusk-quiet', 'dusk-locked',
  'gold', 'gold-edge', 'gold-pool', 'glow', 'glow-soft', 'glow-warm',
  'moss', 'moss-lo', 'moss-hi', 'moss-plain', 'moss-plain-lo', 'leaf', 'wilt', 'wilt-lo',
  'rose', 'rose-deep', 'rose-pale', 'rose-spiral', 'rose-leaf',
  'mushroom-cap', 'mushroom-cap-lo', 'mushroom-cone', 'mushroom-cone-lo', 'mushroom-bolete', 'mushroom-bolete-lo',
  'mushroom-pink', 'mushroom-sage', 'mushroom-stem', 'mushroom-gill',
  'mushroom-dry', 'mushroom-dry-lo', 'mushroom-dry-deep', 'spore', 'spore-wash',
  'warn', 'warn-hatch', 'warn-glow',
  'ruled', 'mark', 'mark-deep', 'mark-light', 'pollen', 'firefly-rib', 'wing',
  'jar-paper', 'jar-rib',
  'level-hard', 'level-expert', 'level-expert-text',
] as const;

/**
 * The board tokens a world tints: each `[data-board-world='<world>']` block in theme.css sets exactly
 * these (docs/plans/2026-12-12-board-colours.md). The firefly's gold, the glow and the states are
 * not among them: they read the same in every world.
 */
export const BOARD_TINT_TOKENS = [
  'night', 'night-deep', 'hill-dusk', 'hill-ink', 'hill-dots', 'paper', 'sumi', 'dusk', 'dusk-edge', 'dusk-wash',
  'gold-edge', 'gold-pool', 'glow-warm', 'moss', 'moss-lo', 'moss-hi', 'moss-plain', 'moss-plain-lo', 'leaf',
  'wilt', 'wilt-lo', 'rose', 'rose-deep', 'rose-pale', 'rose-spiral', 'rose-leaf',
] as const satisfies readonly (typeof COLOR_TOKENS)[number][];

/** The worlds with board tints of their own. A world is added here with its block in theme.css. */
export const BOARD_WORLDS = ['rose', 'orchard', 'glade'] as const;
export type BoardWorld = (typeof BOARD_WORLDS)[number];

/** Which world's colours a garden's board takes, by its chapter's area. Areas with no tint yet take the Rose Bed's. */
const BOARD_WORLD_OF: ReadonlyMap<string, BoardWorld> = new Map([['Rose Bed', 'rose'], ['Orchard', 'orchard'], ['Mushroom Glade', 'glade']]);

export function boardWorldOf(area: string): BoardWorld {
  return BOARD_WORLD_OF.get(area) ?? 'rose';
}

/** Island pieces every world shares (`--ff-isle-<name>`), read by the island renderer. */
export const ISLE_TOKENS = [
  'shadow', 'glow', 'glow-edge', 'door-line', 'wall', 'wall-lo', 'chimney', 'cap', 'cap-lo', 'cap-spot', 'smoke',
  'cat', 'cat-lo', 'cat-ear', 'pad', 'frog', 'frog-eye', 'shell', 'shell-line', 'snail', 'mote',
  'lantern-1', 'lantern-2', 'lantern-3', 'lantern-4', 'lantern-5', 'lantern-glow', 'ink', 'light', 'rose-swirl',
  'silhouette', 'silhouette-lo', 'silhouette-line', 'plank', 'plank-lo', 'rope', 'pot', 'pot-lo', 'sunflower', 'plum',
  'stone', 'stone-lo', 'roof', 'roof-lo',
] as const;

/** Pip's own palette (`--ff-pip-<name>`), the painted Pip of 28 Nov drawn flat (`view/island/pip.ts`). */
export const PIP_TOKENS = [
  'head', 'head-hi', 'head-line', 'eye', 'pupil', 'cheek', 'mouth', 'tip', 'wing', 'wing-deep', 'wing-vein',
  'wing-line', 'belly', 'belly-core', 'belly-hot', 'rib', 'wood', 'tassel', 'cord', 'blossom', 'blossom-heart',
  'forget', 'forget-heart', 'rose', 'rose-line', 'leaf', 'leaf-lo', 'bubble-line',
] as const;

/** One world's palette (`--ff-world-<world>-<key>`): docs/design/garden-worlds.md section 6. */
export const WORLD_KEYS = [
  'sky-top', 'sky-mid', 'sky-low', 'line', 'grass', 'grass-alt', 'cap', 'cap-lo', 'side', 'side-lo', 'path',
  'kerb', 'kerb-lo', 'soil', 'water', 'leaf', 'leaf-lo', 'bloom-1', 'bloom-2', 'bloom-3', 'arch',
  'plinth-1', 'plinth-1-lo', 'plinth-2', 'plinth-2-lo', 'plinth-3', 'plinth-3-lo', 'plinth-4', 'plinth-4-lo',
] as const;

/** The worlds whose palettes are in theme.css. A world is added here when its island is drawn. */
export const WORLDS = ['rose', 'orchard', 'glade'] as const;

export type IsleToken = (typeof ISLE_TOKENS)[number];
export type WorldKey = (typeof WORLD_KEYS)[number];
export type World = (typeof WORLDS)[number];

/** Every island token name, as declared in theme.css (without the `--ff-` prefix). */
export function islandTokenNames(): string[] {
  return [...ISLE_TOKENS.map((t) => `isle-${t}`), ...PIP_TOKENS.map((t) => `pip-${t}`), ...WORLDS.flatMap((w) => WORLD_KEYS.map((k) => `world-${w}-${k}`))];
}

type Camel<S extends string> = S extends `${infer A}-${infer B}` ? `${A}${Capitalize<Camel<B>>}` : S;
export type ColorKey = Camel<(typeof COLOR_TOKENS)[number]>;

export function camel(token: string): string {
  return token.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());
}
