import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOARD_TINT_TOKENS, BOARD_WORLDS, boardWorldOf, camel, COLOR_TOKENS, islandTokenNames } from '../src/view/tokens.ts';

const css = readFileSync(join(import.meta.dirname, '../src/theme.css'), 'utf8');
/** The `--ff-*: #hex` names declared in `selector`'s block. */
function declaredIn(selector: string): string[] {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) return [];
  return [...css.slice(at, css.indexOf('}', at)).matchAll(/--ff-([a-z0-9-]+)\s*:\s*#[0-9a-f]{3,6}\s*;/gi)].map((m) => m[1]!);
}

describe('the board palette is the theme tokens, by name', () => {
  const declared = declaredIn(':root');

  it('lists every color token in theme.css, once, and nothing else', () => {
    const listed = [...COLOR_TOKENS, ...islandTokenNames()];
    expect([...listed].sort()).toEqual([...declared].sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('declares colours only in :root and the world tint blocks', () => {
    const all = [...css.matchAll(/--ff-([a-z0-9-]+)\s*:\s*#[0-9a-f]{3,6}\s*;/gi)].length;
    expect(all).toBe(declared.length + BOARD_WORLDS.reduce((n, w) => n + declaredIn(`[data-board-world='${w}']`).length, 0));
  });

  it.each(BOARD_WORLDS)('tints exactly the board tint tokens in the %s world', (world) => {
    expect(declaredIn(`[data-board-world='${world}']`).sort()).toEqual([...BOARD_TINT_TOKENS].sort());
  });

  it('names each palette key after its token', () => {
    expect(camel('gold-pool')).toBe('goldPool');
    expect(camel('moss-plain-lo')).toBe('mossPlainLo');
    expect(camel('night')).toBe('night');
  });
});

describe('a garden takes its world\'s colours', () => {
  it('by its chapter\'s area', () => {
    expect(boardWorldOf('Rose Bed')).toBe('rose');
    expect(boardWorldOf('Orchard')).toBe('orchard');
    expect(boardWorldOf('Mushroom Glade')).toBe('glade');
  });

  it('and the Rose Bed\'s where its world has no tints yet', () => {
    expect(boardWorldOf('Moon Meadow')).toBe('rose');
    expect(boardWorldOf('__proto__')).toBe('rose');
  });
});
