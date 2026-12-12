import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAYED_CHAPTERS } from '../src/build.ts';
import { createCatalog } from '../src/state/catalog.ts';
import { gardenSketch, journalPages, lifetimeLine, openingPage } from '../src/state/journal.ts';

const LEVELS = join(import.meta.dirname, '../../../levels');
const read = (f: string): unknown => JSON.parse(readFileSync(join(LEVELS, f), 'utf8'));
const catalog = createCatalog({ launch: read('launch.json'), reserve: read('reserve.json'), daily: read('daily.json'), manifest: read('manifest.json') }, PLAYED_CHAPTERS);
const [c1, c2] = catalog.chapters;

describe('journal pages', () => {
  it('a new player: chapter 1 growing with nothing grown, the rest dark; opens on chapter 1', () => {
    const pages = journalPages(catalog.chapters, () => false, []);
    expect(pages.map((p) => p.state)).toEqual(['growing', ...pages.slice(1).map(() => 'dark')]);
    expect(pages[0]!.grown).toBe(0);
    expect(pages[0]!.area).toBe(`The ${c1!.area}`);
    expect(openingPage(pages)).toBe(0);
  });

  it('a finished chapter is done with its card line and totals; the next one grows and the journal opens there', () => {
    const solved = new Set([...c1!.levels, ...c2!.levels.slice(0, 4)]);
    const history = [...solved].map((levelId, i) => ({ levelId, seconds: 30 + i, hints: i === 2 ? 1 : 0, solved: true }));
    const pages = journalPages(catalog.chapters, (id) => solved.has(id), history);
    expect(pages.map((p) => p.state)).toEqual(['done', 'growing', ...pages.slice(2).map(() => 'dark')]);
    expect(pages[0]!.line).toMatch(/glowing/);
    expect(pages[0]!.hints).toBe(1);
    expect(pages[0]!.seconds).toBe(c1!.levels.reduce((sum, _, i) => sum + 30 + i, 0));
    expect(pages[1]!.grown).toBe(4);
    expect(pages[1]!.line).toMatch(/6 gardens to go/);
    expect(pages[1]!.gardens.filter((g) => g.grown).map((g) => g.id)).toEqual(c2!.levels.slice(0, 4));
    expect(openingPage(pages)).toBe(1);
    // The lifetime line adds every chapter up: 14 grown, their time, one seal.
    const seconds = [...solved].reduce((sum, _, i) => sum + 30 + i, 0);
    expect(lifetimeLine(pages)).toBe(`14 gardens grown · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} in the garden · 1 seal`);
  });

  it('the lifetime line before anything is grown, and without a time once totals are trimmed', () => {
    expect(lifetimeLine(journalPages(catalog.chapters, () => false, []))).toBe('Every garden you light is pressed in here.');
    const one = new Set([c1!.levels[0]!]);
    expect(lifetimeLine(journalPages(catalog.chapters, (id) => one.has(id), []))).toBe('1 garden grown');
  });

  it('a chapter with a garden grown out of order is not dark (a save from a later build)', () => {
    const pages = journalPages(catalog.chapters, (id) => id === catalog.chapters[2]!.levels[0], []);
    expect(pages[2]!.state).toBe('growing');
  });

  it('carries each garden’s tier for its difficulty label', () => {
    const pages = journalPages(catalog.chapters, () => false, [], (id) => catalog.levels.get(id)!.tier);
    expect(pages[0]!.gardens.map((g) => g.tier)).toEqual(c1!.levels.map((id) => catalog.levels.get(id)!.tier));
  });

  it('opens on the last chapter when every one is done', () => {
    const pages = journalPages(catalog.chapters, () => true, []);
    expect(pages.every((p) => p.state === 'done')).toBe(true);
    expect(openingPage(pages)).toBe(pages.length - 1);
  });
});

describe('journal totals', () => {
  it('show no totals once the capped history no longer holds every grown garden', () => {
    const solved = new Set(c1!.levels);
    const all = c1!.levels.map((levelId) => ({ levelId, seconds: 40, hints: 0, solved: true }));
    expect(journalPages(catalog.chapters, (id) => solved.has(id), all)[0]!.totalsKnown).toBe(true);
    // The oldest plays trimmed away: the page would undercount, so it says so instead.
    expect(journalPages(catalog.chapters, (id) => solved.has(id), all.slice(3))[0]!.totalsKnown).toBe(false);
    // A quit doesn't count as the garden's play.
    const quit = [...all.slice(1), { levelId: c1!.levels[0]!, seconds: 5, hints: 0, solved: false }];
    expect(journalPages(catalog.chapters, (id) => solved.has(id), quit)[0]!.totalsKnown).toBe(false);
  });
});

describe('garden sketch', () => {
  it('draws the layout with the answer’s fireflies, bushes where the bushes are', () => {
    const id = c1!.levels[0]!;
    const board = catalog.board(id), sol = catalog.solution(id);
    const sk = gardenSketch(board, sol);
    expect(sk.cells).toHaveLength(board.w * board.h);
    sk.cells.forEach((c, i) => {
      if (board.kind[i] === 'void') expect(c).toBeNull();
      else if (board.kind[i] === 'bush' || board.kind[i] === 'mushroom') expect(c).toBe(board.kind[i]);
      else if (board.lantern[i]) expect(c).toBe('lantern');
      else expect(c).toBe(sol.has(i) ? 'firefly' : 'path');
    });
    expect(sk.cells.filter((c) => c === 'firefly').length).toBeGreaterThan(0);
  });

  it('presses a mushroom as a mushroom, not a bush', () => {
    const id = catalog.chapters.find((c) => c.id === 'c11')!.levels[0]!;
    const board = catalog.board(id);
    const sk = gardenSketch(board, catalog.solution(id));
    const mushrooms = board.kind.flatMap((k, i) => (k === 'mushroom' ? [i] : []));
    expect(mushrooms.length).toBeGreaterThan(0);
    for (const i of mushrooms) expect(sk.cells[i]).toBe('mushroom');
  });
});
