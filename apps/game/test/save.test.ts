import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cellCoord, createRng } from '@firefly/core';
import { PLAYED_CHAPTERS } from '../src/build.ts';
import { createCatalog } from '../src/state/catalog.ts';
import { DEFAULT_SETTINGS, MAX_COINS, MAX_PARKED, MAX_SAVE_CHARS, newInstallId, parseSave, plantOpen, SAVE_VERSION, serializeSave, worldFinished } from '../src/state/save.ts';
import { ORCHARD, ROSE_BED } from '../src/state/island/catalog.ts';
import type { SaveData } from '../src/state/save.ts';
import { TIP_IDS } from '../src/state/teach.ts';
import { Play } from '../src/state/play.ts';
import { HISTORY_CAP } from '../src/state/session.ts';
import { MAX_BANKED_HINTS } from '../src/state/wallet.ts';

const LEVELS = join(import.meta.dirname, '../../../levels');
const read = (f: string): unknown => JSON.parse(readFileSync(join(LEVELS, f), 'utf8'));
const catalog = createCatalog({ launch: read('launch.json'), reserve: read('reserve.json'), daily: read('daily.json'), manifest: read('manifest.json') }, PLAYED_CHAPTERS);
const NOW = Date.UTC(2026, 10, 12, 18);
const INSTALL = '0123456789abcdef0123456789abcdef';
const id = catalog.mainPath[4]!;
const board = catalog.board(id);
const solution = [...catalog.solution(id)];
const fresh = () => 'feedfacefeedfacefeedfacefeedface';
const wrong = board.paths.find((c) => !catalog.solution(id).has(c))!;
/** Non-answer path tiles (hint X candidates) and a bush, for the X mark checks. */
const outside = board.paths.filter((c) => !catalog.solution(id).has(c) && !board.lantern[c]);
const bush = board.numbered[0]!;

const daily = catalog.dailyFor('2026-12-10');

function good(): SaveData {
  return {
    install: INSTALL, session: 3, coins: 70, bank: 2,
    solved: new Set(catalog.mainPath.slice(0, 4)),
    history: catalog.mainPath.slice(0, 4).map((l, i) => ({ levelId: l, reason: 'main' as const, solved: true, seconds: 30 + i, hints: 0, endedAt: NOW - 1000 * (4 - i) })),
    playedReserve: new Set([catalog.reserve[0]!.id]),
    quitMain: new Set([catalog.mainPath[3]!]),
    current: { levelId: id, key: catalog.levelKey(id), reason: 'main', placed: [solution[1]!], locked: [solution[0]!],
      crossed: [{ cells: [outside[0]!, outside[1]!], technique: 'T1-satisfied', because: [bush] }, { cells: [outside[3]!], technique: 'wrong', because: [] }],
      marks: [outside[2]!],
      seconds: 12, placements: 3, undos: 1, restarts: 0, hints: 1, priorHints: 2 },
    parked: [],
    settings: { sound: false, motion: 'off', vibration: false },
    tips: new Set(['cross']),
    mapSeen: new Set(),
    worldsSeen: new Set(),
    leaves: new Set(catalog.mainPath.slice(0, 2)),
    giftDay: '2026-12-10',
    dailyDone: '2026-12-09',
    daily: { levelId: daily, key: catalog.levelKey(daily), reason: 'daily', placed: [catalog.board(daily).paths.find((c) => catalog.solution(daily).has(c) && !catalog.board(daily).lantern[c])!],
      locked: [], crossed: [], marks: [], seconds: 40, placements: 2, undos: 0, restarts: 0, hints: 0, priorHints: 0 },
    dailyDay: '2026-12-10',
    planted: new Map([['rose-bed', new Map([['path', 'gravel'], ['tree-1', 'round']])], ['orchard', new Map([['row-1', 'plum'], ['well', 'stone']])]]),
  };
}

/** Edit a serialized save as plain JSON. */
function tamper(edit: (o: Record<string, unknown>) => void): string {
  const o = JSON.parse(serializeSave(good(), catalog)) as Record<string, unknown>;
  edit(o);
  return JSON.stringify(o);
}

describe('one-time tips', () => {
  it('keep known tip ids and drop anything else', () => {
    const { data, problems } = parseSave(tamper((o) => { o.tips = ['cross', 'cross', '__proto__', 7, 'free-coins']; }), catalog, NOW, fresh);
    expect([...data!.tips]).toEqual(['cross']);
    expect(problems.some((p) => p.startsWith('tips'))).toBe(true);
  });

  it('default to none when missing or malformed (older saves have no tips)', () => {
    expect(parseSave(tamper((o) => { delete o.tips; }), catalog, NOW, fresh).data!.tips.size).toBe(0);
    expect(parseSave(tamper((o) => { o.tips = 'cross'; }), catalog, NOW, fresh).data!.tips.size).toBe(0);
  });
});

describe('planted pieces', () => {
  it('a save from before planting has none (null): the game seeds it, and nothing is a problem', () => {
    const { data, problems } = parseSave(tamper((o) => { delete o.planted; }), catalog, NOW, fresh);
    expect(problems).toEqual([]);
    expect(data!.planted).toBeNull();
    // Written back, a null planting stays absent.
    expect(JSON.parse(serializeSave({ ...good(), planted: null }, catalog))).not.toHaveProperty('planted');
  });

  it('keeps each island\'s planting, written back as it was read', () => {
    const { data, problems } = parseSave(serializeSave(good(), catalog), catalog, NOW, fresh);
    expect(problems).toEqual([]);
    expect(data!.planted).toEqual(good().planted);
    expect(JSON.parse(serializeSave(good(), catalog)).planted).toEqual({ 'rose-bed': { path: 'gravel', 'tree-1': 'round' }, orchard: { well: 'stone', 'row-1': 'plum' } });
  });

  it('migrates a save from before the Orchard: its flat planting is the Rose Bed\'s', () => {
    // Only four of chapter 1's gardens are solved, yet the chapter 4 tree stays planted (paid for, never taken back).
    const { data, problems } = parseSave(tamper((o) => { o.planted = { path: 'gravel', 'tree-4': 'round', 'bed-1': 'lava', moat: 'deep' }; }), catalog, NOW, fresh);
    expect([...data!.planted!.keys()]).toEqual(['rose-bed']);
    expect([...data!.planted!.get('rose-bed')!]).toEqual([['path', 'gravel'], ['tree-4', 'round']]);
    expect(problems).toEqual(expect.arrayContaining(['planted.bed-1: not one of its looks; dropped', 'planted: dropped 1 unknown spots']));
    // One broken entry in an old save drops that entry alone, not the whole planting.
    const broken = parseSave(tamper((o) => { o.planted = { path: 'gravel', 'tree-1': 5, 'bed-1': ['x'] }; }), catalog, NOW, fresh);
    expect([...broken.data!.planted!.get('rose-bed')!]).toEqual([['path', 'gravel']]);
    // An old save that had planted nothing yet plants nothing (and is not seeded again).
    expect(parseSave(tamper((o) => { o.planted = {}; }), catalog, NOW, fresh).data!.planted!.size).toBe(0);
  });

  it('checks each island against its own spots and catalog: another island\'s spot, a look it lacks, an unknown island', () => {
    const { data, problems } = parseSave(tamper((o) => {
      o.planted = { 'rose-bed': { path: 'gravel', well: 'stone' }, orchard: { well: 'stone', path: 'gravel', 'row-1': 'roses', lamps: 'round' }, atlantis: { path: 'gravel' }, '???': {} };
    }), catalog, NOW, fresh);
    expect([...data!.planted!.get('rose-bed')!]).toEqual([['path', 'gravel']]);
    // The Orchard's lamps stand on its path, which isn't planted (gravel is the Rose Bed's look).
    expect([...data!.planted!.get('orchard')!]).toEqual([['well', 'stone']]);
    expect(problems).toEqual(expect.arrayContaining([
      'planted: dropped 2 unknown islands', 'planted.rose-bed: dropped 1 unknown spots',
      'planted.orchard.path: not one of its looks; dropped', 'planted.orchard.row-1: not one of its looks; dropped',
      'planted.orchard.lamps: built on a spot that isn\'t planted; dropped',
    ]));
  });

  it('never reads an island through the prototype, nor keeps one that is not an object', () => {
    const { data, problems } = parseSave(tamper((o) => { o.planted = JSON.parse('{"__proto__": {"path": "gravel"}, "constructor": {}, "orchard": "well", "rose-bed": ["path"]}'); }), catalog, NOW, fresh);
    expect(data!.planted!.size).toBe(0);
    expect(problems).toEqual(expect.arrayContaining(['planted: dropped 2 unknown islands', 'planted.orchard is not an object', 'planted.rose-bed is not an object']));
  });

  it('opens Rose Bed spots by Rose Bed chapters only: finishing an Orchard chapter opens none early', () => {
    // The Orchard's chapters played too (as they will be once it ships).
    const ten = createCatalog({ launch: read('launch.json'), reserve: read('reserve.json'), daily: read('daily.json'), manifest: read('manifest.json') }, ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10']);
    const levels = (...ids: string[]) => ten.chapters.filter((c) => ids.includes(c.id)).flatMap((c) => [...c.levels]);
    const opened = (solved: string[]) => ROSE_BED.filter(plantOpen(ten, new Set(solved), 'Rose Bed')).map((s) => s.chapter);
    const before = opened(levels('c1'));
    expect(Math.max(...before)).toBe(2);
    expect(opened(levels('c1', 'c6', 'c7', 'c8', 'c9', 'c10'))).toEqual(before);
  });

  it('opens Orchard spots by Orchard chapters: chapter 1\'s from the start, chapter 2\'s once c6 is finished', () => {
    const ten = createCatalog({ launch: read('launch.json'), reserve: read('reserve.json'), daily: read('daily.json'), manifest: read('manifest.json') }, ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10']);
    const levels = (...ids: string[]) => ten.chapters.filter((c) => ids.includes(c.id)).flatMap((c) => [...c.levels]);
    const opened = (solved: string[]) => Math.max(...ORCHARD.filter(plantOpen(ten, new Set(solved), 'Orchard')).map((s) => s.chapter));
    expect(opened(levels('c1', 'c2', 'c3', 'c4', 'c5'))).toBe(1);
    expect(opened(levels('c1', 'c2', 'c3', 'c4', 'c5', 'c6'))).toBe(2);
  });

  it('plants nothing (but keeps the rest of the save) when planted is not an object', () => {
    const { data, problems } = parseSave(tamper((o) => { o.planted = ['path', 'gravel']; }), catalog, NOW, fresh);
    expect(data!.planted!.size).toBe(0);
    expect(data!.coins).toBe(70);
    expect(problems).toContain('planted is not an object');
  });
});

describe('save round trip', () => {
  it('reads back exactly what was written, with no problems', () => {
    const { data, problems } = parseSave(serializeSave(good(), catalog), catalog, NOW, fresh);
    expect(problems).toEqual([]);
    expect(data).toEqual(good());
  });

  it('stores cells as canonical [row, col], not indices', () => {
    const o = JSON.parse(serializeSave(good(), catalog)) as { current: { locked: unknown } };
    expect(o.current.locked).toEqual([cellCoord(board, solution[0]!)]);
  });

  it('makes a 32-hex install id', () => {
    expect(newInstallId((n) => new Uint8Array(n).fill(171))).toBe('ab'.repeat(16));
  });
});

describe('save validation (rules.md)', () => {
  it('starts fresh on missing or unreadable saves, without throwing', () => {
    for (const raw of [null, '', '{', '[]', '"x"', '42']) {
      expect(parseSave(raw, catalog, NOW, fresh).data).toBeNull();
    }
  });

  it('flags a save from another version so the caller can back it up instead of losing it', () => {
    expect(parseSave(JSON.stringify({ v: 2, coins: 5 }), catalog, NOW, fresh)).toMatchObject({ data: null, unknownVersion: true });
  });

  it('keeps progress when only the install id is malformed', () => {
    const { data, problems } = parseSave(tamper((o) => { o.install = 'not-hex'; }), catalog, NOW, fresh);
    expect(data!.install).toBe(fresh());
    expect(data!.solved).toEqual(good().solved);
    expect(data!.coins).toBe(70);
    expect(problems.join()).toMatch(/install id/);
  });

  it('never locks a lantern, even though lanterns are part of the answer', () => {
    // The played chapters have no lanterns: use a catalog that includes the first lantern chapter.
    const manifest = read('manifest.json') as { chapters: { id: string; levels: string[] }[] };
    const launch = read('launch.json') as { levels: { id: string; twists?: { lanterns?: unknown[] } }[] };
    const lanternLevel = launch.levels.find((l) => (l.twists?.lanterns?.length ?? 0) > 0)!;
    const chapter = manifest.chapters.find((c) => c.levels.includes(lanternLevel.id))!;
    const cat = createCatalog({ launch, reserve: read('reserve.json'), daily: read('daily.json'), manifest }, ['c1', chapter.id]);
    const withLantern = lanternLevel.id;
    const b = cat.board(withLantern);
    const lantern = b.lanterns[0]!;
    const raw = tamper((o) => {
      o.current = { levelId: withLantern, key: cat.levelKey(withLantern), reason: 'main', placed: [], locked: [cellCoord(b, lantern)], seconds: 0, placements: 0, undos: 0, restarts: 0, hints: 0 };
    });
    const parsed = parseSave(raw, cat, NOW, fresh);
    expect(parsed.data!.current).not.toBeNull();
    expect(parsed.data!.current!.locked).toEqual([]);
    expect(parsed.problems.join()).toMatch(/not a placeable answer cell/);
  });

  it('drops a saved board holding more fireflies than the jar', () => {
    const tooMany = board.paths.filter((c) => !board.lantern[c] && c !== solution[0] && !outside.slice(0, 4).includes(c)).slice(0, solution.length).map((c) => cellCoord(board, c));
    const { data, problems } = parseSave(tamper((o) => { (o.current as Record<string, unknown>).placed = tooMany; }), catalog, NOW, fresh);
    expect(data!.current!.placed).toEqual([]);
    expect(data!.current!.locked).toEqual([solution[0]]);
    expect(problems.join()).toMatch(/more fireflies than the jar/);
  });

  it('drops the saved board when the level changed under the same id', () => {
    const { data, problems } = parseSave(tamper((o) => { (o.current as Record<string, unknown>).key = 'deadbeef'; }), catalog, NOW, fresh);
    expect(data!.current).toBeNull();
    expect(data!.coins).toBe(70); // the rest of the save is kept
    expect(problems.join()).toMatch(/level changed/);
    const old = parseSave(tamper((o) => { delete (o.current as Record<string, unknown>).key; }), catalog, NOW, fresh);
    expect(old.data!.current).toBeNull();
  });

  it('refuses an oversized save before parsing it', () => {
    const raw = tamper((o) => { o.pad = 'x'.repeat(MAX_SAVE_CHARS); });
    expect(parseSave(raw, catalog, NOW, fresh).data).toBeNull();
  });

  it('never locks a cell outside the answer: the locked set is dropped', () => {
    const raw = tamper((o) => { (o.current as Record<string, unknown>).locked = [cellCoord(board, solution[0]!), cellCoord(board, wrong)]; });
    const { data, problems } = parseSave(raw, catalog, NOW, fresh);
    expect(data!.current!.locked).toEqual([]);
    expect(problems.join()).toMatch(/not a placeable answer cell/);
  });

  it('drops player fireflies on bushes, off the board, or on a locked cell', () => {
    const bush = board.kind.findIndex((k) => k === 'bush');
    for (const placed of [[cellCoord(board, bush)], [[99, 0]], [[0.5, 1]], [cellCoord(board, solution[0]!)], 'x', [[1]]]) {
      const raw = tamper((o) => { (o.current as Record<string, unknown>).placed = placed; });
      const { data } = parseSave(raw, catalog, NOW, fresh);
      expect(data!.current!.placed, JSON.stringify(placed)).toEqual([]);
      expect(data!.current!.locked).toEqual([solution[0]]); // valid locked cells are kept
    }
  });

  it('caps the bank and coins and never turns a broken balance into a grant', () => {
    for (const [coins, bank] of [[1e12, 1e12], [-5, -1], [Infinity, NaN], ['70', '2'], [3.5, 1.5], [MAX_COINS + 1, MAX_BANKED_HINTS + 1]] as const) {
      const { data } = parseSave(tamper((o) => { o.coins = coins; o.bank = bank; }), catalog, NOW, fresh);
      expect(data!.coins).toBe(0);
      expect(data!.bank).toBe(0);
    }
  });

  it('drops unknown levels, unknown reasons, bad numbers and future timestamps from history', () => {
    const raw = tamper((o) => {
      const h = o.history as Record<string, unknown>[];
      h.push({ ...h[0], levelId: 'nope' }, { ...h[0], reason: 'skip' }, { ...h[0], seconds: -1 }, { ...h[0], endedAt: NOW + 60_000 }, { ...h[0], hints: 1.5 }, 'x' as never);
    });
    const { data, problems } = parseSave(raw, catalog, NOW, fresh);
    expect(data!.history).toHaveLength(4);
    expect(problems.join()).toMatch(/dropped 6 records/);
  });

  it('keeps only known ids in the solved, played-reserve and quit-main sets', () => {
    const raw = tamper((o) => {
      o.solved = [...(o.solved as string[]), 'ghost', 42];
      o.playedReserve = [catalog.mainPath[0], catalog.reserve[1]!.id]; // a main level is not a reserve level
      o.quitMain = [catalog.reserve[0]!.id, catalog.mainPath[2]];
    });
    const { data } = parseSave(raw, catalog, NOW, fresh);
    expect([...data!.solved]).toEqual(catalog.mainPath.slice(0, 4));
    expect([...data!.playedReserve]).toEqual([catalog.reserve[1]!.id]);
    expect([...data!.quitMain]).toEqual([catalog.mainPath[2]]);
  });

  it('caps history length', () => {
    const raw = tamper((o) => {
      const one = (o.history as unknown[])[0];
      o.history = Array.from({ length: HISTORY_CAP * 3 }, () => one);
    });
    expect(parseSave(raw, catalog, NOW, fresh).data!.history).toHaveLength(HISTORY_CAP);
  });

  it('a replay is only ever of a grown garden, and is never parked (an edited save)', () => {
    const unsolved = parseSave(tamper((o) => { (o.current as Record<string, unknown>).reason = 'replay'; }), catalog, NOW, fresh);
    expect(unsolved.data!.current).toBeNull();
    expect(unsolved.problems.join()).toMatch(/replay/);
    const grown = parseSave(tamper((o) => {
      (o.current as Record<string, unknown>).reason = 'replay';
      o.solved = [...(o.solved as string[]), id];
    }), catalog, NOW, fresh);
    expect(grown.data!.current?.reason).toBe('replay');
    const parked = parseSave(tamper((o) => {
      const c = { ...(o.current as Record<string, unknown>), reason: 'replay' };
      o.current = null;
      o.parked = [c];
    }), catalog, NOW, fresh);
    expect(parked.data!.parked).toEqual([]);
  });

  it('falls back to default settings field by field', () => {
    expect(parseSave(tamper((o) => { o.settings = { sound: 'yes', motion: 'wild' }; }), catalog, NOW, fresh).data!.settings).toEqual(DEFAULT_SETTINGS);
    // A save from before Vibration existed keeps its choices and gets vibration on (the default).
    expect(parseSave(tamper((o) => { o.settings = { sound: false, motion: 'on' }; }), catalog, NOW, fresh).data!.settings)
      .toEqual({ sound: false, motion: 'on', vibration: true });
    expect(parseSave(tamper((o) => { o.settings = { sound: true, motion: 'on', vibration: 'buzz' }; }), catalog, NOW, fresh).data!.settings.vibration).toBe(true);
  });

  it('ignores prototype keys and extra fields', () => {
    const raw = `{"v":${SAVE_VERSION},"install":"${INSTALL}","__proto__":{"coins":999},"constructor":{"x":1},"coins":5,"bank":0,"session":1,"admin":true}`;
    const { data } = parseSave(raw, catalog, NOW, fresh);
    expect(data!.coins).toBe(5);
    expect(({} as Record<string, unknown>).coins).toBeUndefined();
    expect(JSON.parse(serializeSave(data!, catalog))).not.toHaveProperty('admin');
  });
});

describe('map seen chapters (the unlock flight plays once)', () => {
  const c1 = catalog.chapters[0]!;
  const finishedC1 = (): SaveData => ({ ...good(), current: null, solved: new Set(c1.levels), mapSeen: new Set([c1.id]) });

  it('round-trips the chapters the map has shown finished', () => {
    const back = parseSave(serializeSave(finishedC1(), catalog), catalog, NOW, fresh);
    expect(back.problems).toEqual([]);
    expect([...back.data!.mapSeen]).toEqual([c1.id]);
  });

  it('keeps leaves only for solved gardens, and reads an older save with none as no leaves', () => {
    const back = parseSave(serializeSave(good(), catalog), catalog, NOW, fresh);
    expect([...back.data!.leaves]).toEqual(catalog.mainPath.slice(0, 2));
    const raw = JSON.parse(serializeSave(good(), catalog)) as Record<string, unknown>;
    // A leaf for an unsolved garden, an unknown id, junk: dropped, never a grant.
    raw.leaves = [catalog.mainPath[0], catalog.mainPath[9], 'zz-99', 7, '__proto__'];
    const odd = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect([...odd.data!.leaves]).toEqual([catalog.mainPath[0]]);
    expect(odd.problems.some((p) => p.includes('leaves'))).toBe(true);
    raw.leaves = 'all';
    expect(parseSave(JSON.stringify(raw), catalog, NOW, fresh).data!.leaves.size).toBe(0);
    delete raw.leaves;
    expect(parseSave(JSON.stringify(raw), catalog, NOW, fresh).data!.leaves.size).toBe(0);
  });

  it('keeps the daily: its last solved day, and a daily board only in its own slot', () => {
    const back = parseSave(serializeSave(good(), catalog), catalog, NOW, fresh).data!;
    expect(back.dailyDone).toBe('2026-12-09');
    expect(back.daily).toEqual(good().daily);
    expect(back.dailyDay).toBe('2026-12-10');
    // Undated, a daily board can't be told from the same garden a year on: it is dropped.
    for (const bad of [undefined, '2026-02-30', 7]) {
      const undated = parseSave(tamper((o) => { if (bad === undefined) delete o.dailyDay; else o.dailyDay = bad; }), catalog, NOW, fresh);
      expect(undated.data!.daily).toBeNull();
      expect(undated.data!.dailyDay).toBeNull();
    }
    for (const bad of ['2026-02-30', 20261209, null, {}]) {
      const odd = parseSave(tamper((o) => { o.dailyDone = bad; }), catalog, NOW, fresh);
      expect(odd.data!.dailyDone).toBeNull();
    }
    // A daily slot holds only a daily, played as one.
    const asMain = parseSave(tamper((o) => { (o.daily as Record<string, unknown>).reason = 'main'; }), catalog, NOW, fresh);
    expect(asMain.data!.daily).toBeNull();
    expect(asMain.problems.some((p) => p.startsWith('daily'))).toBe(true);
    const pathInDaily = parseSave(tamper((o) => { o.daily = { ...(o.current as object), reason: 'daily' }; }), catalog, NOW, fresh);
    expect(pathInDaily.data!.daily).toBeNull();
    // And no daily ever stands in for a path garden: not as the current board, parked, solved or in history.
    const dailyAsCurrent = parseSave(tamper((o) => { o.current = { ...(o.daily as object), reason: 'main' }; }), catalog, NOW, fresh);
    expect(dailyAsCurrent.data!.current).toBeNull();
    const dailyCurrent = parseSave(tamper((o) => { o.current = o.daily; }), catalog, NOW, fresh);
    expect(dailyCurrent.data!.current).toBeNull();
    const dailyParked = parseSave(tamper((o) => { o.parked = [{ ...(o.daily as object), reason: 'retry' }]; }), catalog, NOW, fresh);
    expect(dailyParked.data!.parked).toEqual([]);
    const dailySolved = parseSave(tamper((o) => { o.solved = [...(o.solved as string[]), daily]; }), catalog, NOW, fresh);
    expect(dailySolved.data!.solved.has(daily)).toBe(false);
    const dailyHistory = parseSave(tamper((o) => {
      o.history = [...(o.history as object[]), { levelId: daily, reason: 'main', solved: true, seconds: 10, hints: 0, endedAt: NOW - 10 }];
    }), catalog, NOW, fresh);
    expect(dailyHistory.data!.history.some((h) => h.levelId === daily)).toBe(false);
    expect(parseSave(tamper((o) => { delete o.dailyDone; delete o.daily; }), catalog, NOW, fresh).data!.daily).toBeNull();
  });

  it('ignores the replay count older saves carry (replays are gone) without calling it a problem', () => {
    const old = parseSave(tamper((o) => { o.replays = { day: '2026-12-10', count: 4 }; }), catalog, NOW, fresh);
    expect(old.data).not.toBeNull();
    expect(old.problems.some((p) => p.includes('replays'))).toBe(false);
    expect(serializeSave(old.data!, catalog)).not.toContain('replays');
  });

  it('keeps the welcome gift\'s day only when it is a real day; an older save has none', () => {
    expect(parseSave(serializeSave(good(), catalog), catalog, NOW, fresh).data!.giftDay).toBe('2026-12-10');
    for (const bad of ['2026-02-30', '2026-12-10T00:00', 20261210, ['2026-12-10'], { day: '2026-12-10' }, '']) {
      const odd = parseSave(tamper((o) => { o.giftDay = bad; }), catalog, NOW, fresh);
      expect(odd.data!.giftDay).toBeNull();
      expect(odd.problems.some((p) => p.startsWith('giftDay'))).toBe(true);
    }
    const older = parseSave(tamper((o) => { delete o.giftDay; }), catalog, NOW, fresh);
    expect(older.data!.giftDay).toBeNull();
    expect(older.problems).toEqual([]);
    // A save without one writes none.
    expect(JSON.parse(serializeSave({ ...good(), giftDay: null }, catalog))).not.toHaveProperty('giftDay');
  });

  it('reads an older save with no mapSeen as nothing seen', () => {
    const raw = JSON.parse(serializeSave(finishedC1(), catalog)) as Record<string, unknown>;
    delete raw.mapSeen;
    const back = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect(back.problems).toEqual([]);
    expect(back.data!.mapSeen.size).toBe(0);
  });

  it('drops unknown chapters, chapters this save has not finished, and non-lists', () => {
    const raw = JSON.parse(serializeSave(finishedC1(), catalog)) as Record<string, unknown>;
    raw.mapSeen = [c1.id, catalog.chapters[1]!.id, 'c99', 7, '__proto__'];
    const back = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect([...back.data!.mapSeen]).toEqual([c1.id]);
    expect(back.problems.some((p) => p.includes('mapSeen'))).toBe(true);
    raw.mapSeen = 'c1';
    const bad = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect(bad.data!.mapSeen.size).toBe(0);
    expect(bad.problems).toContain('mapSeen is not a list');
  });
});

describe('worlds seen (the world flight plays once)', () => {
  const rose = catalog.chapters.filter((c) => c.area === 'Rose Bed').flatMap((c) => [...c.levels]);
  const finishedRose = (): SaveData => ({ ...good(), current: null, solved: new Set(rose), worldsSeen: new Set(['rose-bed']) });

  it('round-trips an island whose flight on has played', () => {
    const back = parseSave(serializeSave(finishedRose(), catalog), catalog, NOW, fresh);
    expect(back.problems).toEqual([]);
    expect([...back.data!.worldsSeen]).toEqual(['rose-bed']);
  });

  it('reads an older save with none as no flight seen, so a finished Rose Bed still flies once', () => {
    const raw = JSON.parse(serializeSave(finishedRose(), catalog)) as Record<string, unknown>;
    delete raw.worldsSeen;
    const back = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect(back.problems).toEqual([]);
    expect(back.data!.worldsSeen.size).toBe(0);
  });

  it('drops an island not finished, one with no next island, unknown ids and non-lists', () => {
    const raw = JSON.parse(serializeSave(finishedRose(), catalog)) as Record<string, unknown>;
    // The Orchard's chapters aren't all solved; the islet has no island after it.
    raw.worldsSeen = ['rose-bed', 'orchard', 'mystery', 'moon', 7, '__proto__'];
    const back = parseSave(JSON.stringify(raw), catalog, NOW, fresh);
    expect([...back.data!.worldsSeen]).toEqual(['rose-bed']);
    expect(back.problems.some((p) => p.includes('worldsSeen'))).toBe(true);
    const unfinished = JSON.parse(serializeSave({ ...finishedRose(), solved: new Set(rose.slice(1)) }, catalog)) as Record<string, unknown>;
    unfinished.worldsSeen = ['rose-bed'];
    expect(parseSave(JSON.stringify(unfinished), catalog, NOW, fresh).data!.worldsSeen.size).toBe(0);
    raw.worldsSeen = 'rose-bed';
    expect(parseSave(JSON.stringify(raw), catalog, NOW, fresh).problems).toContain('worldsSeen is not a list');
  });
});

describe('X marks in a save (hint X marks and the player\'s own)', () => {
  const cur = (o: Record<string, unknown>) => o.current as Record<string, unknown>;
  const at = (c: number) => cellCoord(board, c);
  const group = (cells: number[], technique: unknown = 'T1-satisfied') => ({ cells: cells.map(at), technique, because: [at(bush)] });
  const parse = (edit: (c: Record<string, unknown>) => void) => parseSave(tamper((o) => edit(cur(o))), catalog, NOW, fresh);

  it('loads saves from before X marks existed with none', () => {
    const { data, problems } = parse((c) => { delete c.crossed; delete c.marks; });
    expect(problems).toEqual([]);
    expect(data!.current!.crossed).toEqual([]);
    expect(data!.current!.marks).toEqual([]);
  });

  it('keeps hint X marks only on path tiles outside the answer: one bad tile drops every group', () => {
    for (const bad of [solution[2]!, bush, outside[0]!]) {
      // outside[0] twice: a tile in two groups.
      const { data, problems } = parse((c) => { c.crossed = [group([outside[0]!]), group([bad])]; });
      expect(data!.current!.crossed).toEqual([]);
      expect(problems.some((p) => p.startsWith('current.crossed'))).toBe(true);
    }
  });

  it('refuses unknown techniques, empty or oversized groups, and anything not a list of groups', () => {
    const bads: unknown[] = [
      [group([outside[0]!, outside[0]!])], // one tile twice in a group: Play would throw on it
      [group([outside[0]!], 'T9-magic')], [group([outside[0]!], '__proto__')], [group([outside[0]!], 'toString')],
      [group([])], [group(outside.slice(0, 7))], [group([outside[0]!, outside[1]!], 'wrong')], [{ cells: [at(outside[0]!)], technique: 'T1-satisfied' }],
      'x', {}, [7], [{ cells: [[-1, 0]], technique: 'T1-satisfied', because: [] }],
    ];
    for (const crossed of bads) {
      const { data } = parse((c) => { c.crossed = crossed; });
      expect(data!.current!.crossed, JSON.stringify(crossed)).toEqual([]);
    }
  });

  it('keeps the player\'s X marks only on free path tiles: not a bush, firefly, lantern or hint X', () => {
    for (const bad of [bush, solution[1]!, outside[0]!]) {
      const { data, problems } = parse((c) => { c.marks = [at(outside[3]!), at(bad)]; });
      expect(data!.current!.marks).toEqual([]);
      expect(problems.some((p) => p.startsWith('current.marks'))).toBe(true);
    }
    // A player X on an answer tile is fine: X marks are never judged.
    const { data } = parse((c) => { c.marks = [at(solution[3]!)]; });
    expect(data!.current!.marks).toEqual([solution[3]!]);
  });

  it('drops player fireflies sitting on a hint X', () => {
    const { data, problems } = parse((c) => { c.placed = [at(outside[0]!)]; });
    expect(data!.current!.placed).toEqual([]);
    expect(problems.some((p) => p.startsWith('current.placed'))).toBe(true);
  });
});

describe('parked boards (quit levels kept for their retry)', () => {
  const quitId = catalog.mainPath[6]!;
  const qb = catalog.board(quitId);
  const qsol = [...catalog.solution(quitId)];
  const parkedPlay = (levelId: string) => ({
    levelId, key: catalog.levelKey(levelId), reason: 'retry' as const, placed: [], locked: [], crossed: [], marks: [], seconds: 9, placements: 2, undos: 0, restarts: 0, hints: 0, priorHints: 0,
  });

  it('round-trips a parked board with its fireflies', () => {
    const d = { ...good(), parked: [{ ...parkedPlay(quitId), placed: [qsol[0]!], locked: [qsol[1]!] }] };
    expect(parseSave(serializeSave(d, catalog), catalog, NOW, fresh).data!.parked).toEqual(d.parked);
    void qb;
  });

  it('keeps the newest copy when a level is parked twice', () => {
    const raw = tamper((o) => { o.parked = [{ ...parkedPlay(quitId), seconds: 1 }, { ...parkedPlay(quitId), seconds: 2 }]; });
    expect(parseSave(raw, catalog, NOW, fresh).data!.parked.map((p) => p.seconds)).toEqual([2]);
  });

  it('drops parked boards for the current level, solved levels, duplicates and unknown levels, and caps the list', () => {
    const raw = tamper((o) => {
      o.parked = [
        parkedPlay(id), // the current level
        parkedPlay(catalog.mainPath[0]!), // solved in good()
        parkedPlay(quitId),
        parkedPlay(quitId), // duplicate
        { ...parkedPlay(quitId), levelId: 'nope' },
      ];
    });
    expect(parseSave(raw, catalog, NOW, fresh).data!.parked.map((p) => p.levelId)).toEqual([quitId]);
    const many = tamper((o) => { o.parked = catalog.mainPath.slice(8, 8 + MAX_PARKED + 3).map(parkedPlay); });
    expect(parseSave(many, catalog, NOW, fresh).data!.parked.length).toBeLessThanOrEqual(MAX_PARKED);
  });

  it('validates parked cells like the current board: no locked cell outside the answer', () => {
    const wrong = qb.paths.find((c) => !catalog.solution(quitId).has(c))!;
    const raw = tamper((o) => { o.parked = [{ ...parkedPlay(quitId), locked: [cellCoord(qb, wrong)] }]; });
    expect(parseSave(raw, catalog, NOW, fresh).data!.parked[0]!.locked).toEqual([]);
  });
});

describe('save fuzz', () => {
  const rng = createRng(20261112);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rng.next() * xs.length)]!;
  const junk = (depth: number): unknown => {
    const r = rng.next();
    if (depth > 2 || r < 0.3) return pick([null, true, -1, 0, 1, 1e300, -0, NaN, 'x', '__proto__', '', [], {}, 3.14, Infinity]);
    if (r < 0.6) return Array.from({ length: Math.floor(rng.next() * 6) }, () => junk(depth + 1));
    const o: Record<string, unknown> = {};
    for (let i = 0; i < 5; i++) o[pick(['levelId', 'reason', 'placed', 'locked', 'coins', 'bank', 'x', '__proto__', 'constructor', 'seconds', 'toString', 'valueOf'])] = junk(depth + 1);
    return o;
  };
  const FIELDS = ['session', 'coins', 'bank', 'solved', 'history', 'playedReserve', 'quitMain', 'current', 'parked', 'settings', 'mapSeen', 'worldsSeen', 'tips'];

  it('never throws, never locks a wrong cell, never exceeds a cap, over 3000 hostile saves', () => {
    for (let i = 0; i < 3000; i++) {
      const raw = tamper((o) => {
        for (const f of FIELDS) if (rng.next() < 0.4) o[f] = junk(0);
        // The version field too: an object whose toString isn't a function must not throw.
        if (rng.next() < 0.1) o.v = rng.next() < 0.5 ? junk(0) : { toString: 1, valueOf: 1 };
        if (rng.next() < 0.3) {
          o.parked = Array.from({ length: Math.floor(rng.next() * 9) }, () => {
            const lid = pick([...catalog.mainPath, 'nope']);
            const kb = catalog.has(lid) ? catalog.board(lid) : null;
            return { levelId: lid, key: kb ? catalog.levelKey(lid) : 'x', reason: pick(['retry', 'main', 'skip']),
              placed: junk(1), locked: Array.from({ length: Math.floor(rng.next() * 3) }, () => [Math.floor(rng.next() * 9), Math.floor(rng.next() * 9)]) };
          });
        }
        // Real chapter ids too (finished or not, repeated, in long lists), so the finished check is reached.
        if (rng.next() < 0.3) o.mapSeen = Array.from({ length: Math.floor(rng.next() * 40) }, () => pick([...catalog.chapters.map((c) => c.id), 'c99', 7, '__proto__']));
        if (rng.next() < 0.3) o.worldsSeen = Array.from({ length: Math.floor(rng.next() * 8) }, () => pick(['rose-bed', 'orchard', 'mystery', 'moon', 7, '__proto__']));
        if (rng.next() < 0.3) o.tips = Array.from({ length: Math.floor(rng.next() * 40) }, () => pick(['cross', 'nope', 7, '__proto__', null]));
        if (rng.next() < 0.3) o.solved = rng.next() < 0.5 ? [...catalog.chapters[0]!.levels] : catalog.mainPath.slice(0, Math.floor(rng.next() * 30));
        if (rng.next() < 0.3 && o.current && typeof o.current === 'object') {
          const cur = o.current as Record<string, unknown>;
          cur.levelId = pick([...catalog.mainPath, catalog.reserve[0]!.id, 'nope']);
          // Keep the fingerprint in step so the fuzz reaches the cell checks, not the early drop.
          if (catalog.has(cur.levelId as string)) cur.key = catalog.levelKey(cur.levelId as string);
          cur.locked = Array.from({ length: Math.floor(rng.next() * 4) }, () => [Math.floor(rng.next() * 9) - 1, Math.floor(rng.next() * 9) - 1]);
          const cell = () => [Math.floor(rng.next() * 9) - 1, Math.floor(rng.next() * 9) - 1];
          if (rng.next() < 0.5) {
            cur.crossed = rng.next() < 0.2 ? junk(0) : Array.from({ length: Math.floor(rng.next() * 4) }, () => ({
              cells: Array.from({ length: Math.floor(rng.next() * 6) }, cell),
              technique: pick(['T1-satisfied', 'T2-bush-room', 'T3-count-bound', 'T9', '__proto__', 'constructor', 7]),
              because: rng.next() < 0.8 ? Array.from({ length: Math.floor(rng.next() * 3) }, cell) : junk(1),
            }));
          }
          if (rng.next() < 0.5) cur.marks = rng.next() < 0.2 ? junk(0) : Array.from({ length: Math.floor(rng.next() * 6) }, cell);
        }
      });
      const { data } = parseSave(raw, catalog, NOW, fresh);
      if (!data) continue;
      expect(data.coins).toBeLessThanOrEqual(MAX_COINS);
      expect(data.bank).toBeLessThanOrEqual(MAX_BANKED_HINTS);
      expect(data.history.length).toBeLessThanOrEqual(HISTORY_CAP);
      expect(data.parked.length).toBeLessThanOrEqual(MAX_PARKED);
      expect(new Set(data.parked.map((p) => p.levelId)).size).toBe(data.parked.length);
      for (const pk of data.parked) {
        expect(data.solved.has(pk.levelId)).toBe(false);
        expect(pk.levelId).not.toBe(data.current?.levelId);
        const sol = catalog.solution(pk.levelId);
        expect(pk.locked.every((c) => sol.has(c))).toBe(true);
      }
      // The map's seen chapters are always real chapters this save has finished.
      for (const c of data.mapSeen) {
        const ch = catalog.chapters.find((x) => x.id === c);
        expect(ch, `mapSeen holds unknown ${c}`).toBeDefined();
        expect(ch!.levels.every((l) => data.solved.has(l))).toBe(true);
      }
      // Worlds seen are only islands this save has finished, with an island after them.
      for (const w of data.worldsSeen) expect(worldFinished(w, catalog, data.solved), `worldsSeen holds ${w}`).toBe(true);
      // Tips are only known tip ids.
      for (const t of data.tips) expect(TIP_IDS.has(t), `tips holds unknown ${String(t)}`).toBe(true);
      const cur = data.current;
      if (cur) {
        const sol = catalog.solution(cur.levelId);
        expect(cur.locked.every((c) => sol.has(c))).toBe(true);
        const b = catalog.board(cur.levelId);
        expect(cur.placed.every((c) => b.kind[c] === 'path' && !cur.locked.includes(c))).toBe(true);
        // A hint X is never on an answer tile (it would mislead the player and the hint's grader).
        const xs = cur.crossed.flatMap((g) => g.cells);
        // Whatever parses must also resume: a parsed board never makes Play throw.
        expect(() => new Play(b, sol, { now: () => 0 }, cur)).not.toThrow();
        expect(xs.every((c) => b.kind[c] === 'path' && !sol.has(c))).toBe(true);
        expect(new Set(xs).size).toBe(xs.length);
        expect(cur.marks.every((c) => b.kind[c] === 'path' && !b.lantern[c] && !xs.includes(c) && !cur.placed.includes(c))).toBe(true);
        expect(cur.placed.every((c) => !xs.includes(c))).toBe(true);
      }
      // A parsed save always serializes and re-parses to itself.
      expect(parseSave(serializeSave(data, catalog), catalog, NOW, fresh).data).toEqual(data);
    }
  });
});
