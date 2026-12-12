/**
 * Contrast ratchet: the token pairs that carry text and game state must keep
 * WCAG 2.x contrast as the theme is tuned. Text needs 4.5:1; bush numbers
 * (24 px and up) and state graphics need 3:1. A token change that breaks a pair
 * fails the build: fix the token, never this list.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOARD_WORLDS } from '../apps/game/src/view/tokens.ts';

const THEME = join(import.meta.dirname, '..', 'apps/game/src/theme.css');

/** The body of the theme's `selector { ... }` block (`:root`, or a world's board tints). */
function block(css: string, selector: string): string {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) return '';
  return css.slice(at, css.indexOf('}', at));
}

/** Every `--ff-*: #hex` declaration in `css`. */
function readTokens(css: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/--ff-([a-z0-9-]+)\s*:\s*(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\s*;/gi)) {
    let hex = m[2]!.toLowerCase();
    if (hex.length === 4) hex = `#${hex[1]!.repeat(2)}${hex[2]!.repeat(2)}${hex[3]!.repeat(2)}`;
    out.set(m[1]!, hex);
  }
  return out;
}

function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5;
const LARGE = 3;

/** [foreground token, background token, minimum ratio, what it carries]. */
const PAIRS: readonly (readonly [string, string, number, string])[] = [
  // Text on the night
  ['paper', 'night', TEXT, 'titles and labels on the night'],
  ['paper-quiet', 'night', TEXT, 'secondary text on the night (garden count, captions)'],
  // Text on paper
  ['sumi', 'paper', TEXT, 'text on paper chrome'],
  ['sumi-soft', 'paper', TEXT, 'body text on paper'],
  ['sumi-quiet', 'paper', TEXT, 'small labels on paper'],
  ['sumi', 'paper-dim', TEXT, 'locked map stop label'],
  ['sumi-quiet', 'paper-dim', TEXT, 'locked map stop caption'],
  ['sumi', 'paper-warm', TEXT, 'coin badge'],
  ['on-seal', 'seal', TEXT, 'text on the seal-red action'],
  ['seal-ink', 'paper', TEXT, 'hint status title on the paper card'],
  ['rose-spiral', 'paper', TEXT, 'warning status title on the paper card'],
  ['sumi', 'gold', TEXT, 'coin badge and hint chip text over gold'],
];

/** The board's pairs, held in the root colours and in every world's tints. */
const BOARD_PAIRS: readonly (readonly [string, string, number, string])[] = [
  // Board numbers (Young Serif, 24 px and up)
  ['paper', 'moss', LARGE, 'bush number, wanting'],
  ['gold', 'moss', LARGE, 'bush number, happy'],
  ['warn', 'wilt', LARGE, 'bush number, too many'],
  ['paper', 'mushroom-cap', LARGE, 'mushroom number, wanting'],
  ['gold', 'mushroom-cap', LARGE, 'mushroom number, happy'],
  ['warn', 'mushroom-dry-lo', LARGE, 'mushroom number, too many (the shrivelled cap)'],
  // State graphics on the dark tile
  ['mark', 'dusk', LARGE, 'X mark on a dark tile'],
  ['mark-deep', 'gold', LARGE, 'X mark edge on a lit tile'],
  ['gold', 'dusk', LARGE, 'hint reason outline'],
  ['gold', 'moss', LARGE, 'filled bush dots'],
  ['paper', 'moss', LARGE, 'empty bush dots'],
  ['gold', 'moss-plain-lo', LARGE, 'filled mushroom dots, on its moss'],
  ['paper', 'moss-plain-lo', LARGE, 'empty mushroom dots, on its moss'],
  ['gold', 'wilt-lo', LARGE, 'filled dots, too many (a wilted bush or mushroom)'],
  ['warn', 'wilt-lo', LARGE, 'the extra dots, too many'],
];

describe('contrast math', () => {
  it('matches known WCAG ratios', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrast('#767676', '#ffffff')).toBeGreaterThan(4.5);
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.5);
  });

  it('reads short and long hex tokens', () => {
    const t = readTokens(':root { --ff-a: #fff; --ff-b-c: #1C2740; }');
    expect(t.get('a')).toBe('#ffffff');
    expect(t.get('b-c')).toBe('#1c2740');
  });
});

const css = readFileSync(THEME, 'utf8');

describe('theme tokens keep their contrast', () => {
  const tokens = readTokens(block(css, ':root'));

  it.each([...PAIRS, ...BOARD_PAIRS])('%s on %s ≥ %s:1 (%s)', (fg, bg, min) => {
    const a = tokens.get(fg), b = tokens.get(bg);
    expect(a, `--ff-${fg} is missing from theme.css`).toBeDefined();
    expect(b, `--ff-${bg} is missing from theme.css`).toBeDefined();
    const ratio = contrast(a!, b!);
    expect(ratio, `--ff-${fg} on --ff-${bg} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
  });
});

describe.each(BOARD_WORLDS)('the board in the %s world keeps its contrast', (world) => {
  const tints = readTokens(block(css, `[data-board-world='${world}']`));
  const tokens = new Map([...readTokens(block(css, ':root')), ...tints]);

  it('has its tints in theme.css', () => expect(tints.size).toBeGreaterThan(0));

  it.each(BOARD_PAIRS)('%s on %s ≥ %s:1 (%s)', (fg, bg, min) => {
    const ratio = contrast(tokens.get(fg)!, tokens.get(bg)!);
    expect(ratio, `--ff-${fg} on --ff-${bg} in ${world} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
  });
});
