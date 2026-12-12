import { isDay, type Day } from './days.ts';
import { cellCoord, cellIndex, canPlace, HINT_CROSS_MAX } from '@firefly/core';
import type { Board, Coord, NextReason, PlayRecord } from '@firefly/core';
import type { Catalog } from './catalog.ts';
import { isTechnique } from './play.ts';
import type { CrossGroup } from './play.ts';
import { HISTORY_CAP } from './session.ts';
import { CHAIN } from './island/chain.ts';
import { HOMES } from './island/homes.ts';
import type { Plantings } from './island/homes.ts';
import { openByChapters, parsePlantings, serializePlantings } from './island/planted.ts';
import { isTipId, TIP_IDS } from './teach.ts';
import type { TipId } from './teach.ts';
import { MAX_BANKED_HINTS, MAX_COINS } from './wallet.ts';

export { MAX_COINS };

/**
 * Saved progress: one versioned JSON document under one storage key.
 *
 * Everything read back is untrusted (a corrupt, stale or hand-edited save),
 * so `parseSave` validates field by field, per docs/references/rules.md
 * ("Hints", "Saved progress"): unknown levels and reasons are dropped,
 * numbers must be finite and in range, timestamps not in the future, a locked
 * hint cell must be a cell of that level's unique answer, a hint X must be a
 * path cell outside it (with a known technique), player fireflies and X marks
 * must be path cells holding nothing else, and the coin balance and hint bank are capped. A bad field falls
 * back to a safe default on its own; a wholly unreadable save starts fresh.
 * It never throws. Cells are stored as canonical [row, col], so the board's
 * on-screen rotation never reaches a save.
 */

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'progress';
/** A save larger than this is not ours (ours is a few KB): start fresh rather than parse it. */
export const MAX_SAVE_CHARS = 256_000;
/** Quit boards kept for their retry (oldest dropped first). */
export const MAX_PARKED = 5;
/** Sessions counter cap: below the event schema's count bound even after the next launch adds one. */
const MAX_SESSIONS = 1e9 - 2;

export type MotionSetting = 'device' | 'on' | 'off';

export interface Settings {
  readonly sound: boolean;
  readonly motion: MotionSetting;
  /** Buzz on taps, clashes, hints and solves where the device can (Android browsers, the iOS app). */
  readonly vibration: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, motion: 'device', vibration: true };

/** The level on the board when the game was closed. */
export interface CurrentPlay {
  readonly levelId: string;
  /** `catalog.levelKey` when saved: a mismatch means the level changed, so the board is dropped. */
  readonly key: string;
  readonly reason: NextReason;
  readonly placed: readonly number[];
  /** Hint fireflies from saves made before hints stopped placing them (answer cells). */
  readonly locked: readonly number[];
  /** Hint X marks, one group per hint: path cells outside the answer. */
  readonly crossed: readonly CrossGroup[];
  /** The player's own X marks (free, never judged). */
  readonly marks: readonly number[];
  readonly seconds: number;
  readonly placements: number;
  readonly undos: number;
  readonly restarts: number;
  readonly hints: number;
  /** Hints this board took in earlier plays (a retry keeps its garden's free hints used). */
  readonly priorHints: number;
}

export interface SaveData {
  /** Random hex id from first launch (analytics only; never tied to a person). */
  readonly install: string;
  /** Sittings so far, for analytics. */
  readonly session: number;
  readonly coins: number;
  readonly bank: number;
  readonly solved: ReadonlySet<string>;
  readonly history: readonly PlayRecord[];
  readonly playedReserve: ReadonlySet<string>;
  readonly quitMain: ReadonlySet<string>;
  readonly current: CurrentPlay | null;
  /**
   * Boards of levels the player left unsolved (a quit), kept so the retry resumes them.
   * Same validation as `current`; never the current level or a solved one.
   */
  readonly parked: readonly CurrentPlay[];
  readonly settings: Settings;
  /** One-time tips already shown (unknown ids are dropped on load). */
  readonly tips: ReadonlySet<TipId>;
  /**
   * Chapters the garden map has already shown finished (its unlock flight played). Only known
   * chapters whose every level is solved; anything else is dropped.
   */
  readonly mapSeen: ReadonlySet<string>;
  /**
   * Islands whose world flight on to the next island has played (chain island ids). Only an island
   * with a next one, whose area this build plays and this save has finished; anything else is
   * dropped. Absent in older saves: a save that finished an island before this existed plays its
   * flight once.
   */
  readonly worldsSeen: ReadonlySet<string>;
  /** Gardens with their no-hint leaf. Only solved gardens; anything else is dropped. Absent in older saves. */
  readonly leaves: ReadonlySet<string>;
  /** The day of the last welcome-back gift (or of a new save's first sitting); null when absent or broken. */
  readonly giftDay: Day | null;
  /** The last day whose daily garden was solved (return-coins plan, 3); null when absent or broken. */
  readonly dailyDone: Day | null;
  /**
   * A daily garden left mid-play, in its own slot so the path's board is never displaced. Only a
   * daily level with reason `daily` (and no daily is ever `current` or parked); the game drops it
   * once its day has passed.
   */
  readonly daily: CurrentPlay | null;
  /** The day the saved daily board was opened on: without one the board is dropped (it can't be dated). */
  readonly dailyDay: Day | null;
  /**
   * Each island's planted pieces (island id → spot → look), each checked against its island and
   * catalog (`parsePlantings`; a save from before the Orchard kept the Rose Bed's flat, and it
   * migrates). null when the save has none: a save from before planting, which the game seeds with
   * what had grown on the Rose Bed by chapter so nothing disappears (island home plan, assumption
   * 11). Neither is a new schema version, so older saves keep their progress.
   */
  readonly planted: Plantings | null;
}

export interface ParsedSave {
  /** null when there was no save, or nothing in it was usable: start fresh. */
  readonly data: SaveData | null;
  /**
   * A save from a different (likely newer) build. The caller keeps a backup of
   * the raw text before starting fresh, so a rollback never destroys progress.
   */
  readonly unknownVersion?: boolean;
  /** What was dropped or reset, for the dev console and tests. */
  readonly problems: readonly string[];
}

const REASONS: ReadonlySet<string> = new Set<NextReason>([
  'main', 'retry', 'warm-up', 'breather-after-quit', 'breather-after-long', 'breather-after-hints', 'replay',
]);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
const isSeconds = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 7 * 86_400;
/** Same shape `validateEvent` accepts for an install id. */
export const isInstallId = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f-]{16,64}$/i.test(v) && (v.match(/[0-9a-f]/gi) ?? []).length >= 16;
/** Own property only: a key like "__proto__" must never read through to Object.prototype. */
const own = (o: Record<string, unknown>, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);

function idSet(v: unknown, allowed: ReadonlySet<string> | ((id: string) => boolean), cap: number, name: string, problems: string[]): Set<string> {
  const out = new Set<string>();
  if (v === undefined) return out;
  if (!Array.isArray(v)) {
    problems.push(`${name} is not a list`);
    return out;
  }
  const ok = typeof allowed === 'function' ? allowed : (id: string) => allowed.has(id);
  let dropped = 0;
  for (const id of v.slice(0, cap * 2)) {
    if (typeof id === 'string' && ok(id) && out.size < cap) out.add(id);
    else dropped++;
  }
  if (dropped > 0 || v.length > cap * 2) problems.push(`${name}: dropped ${dropped + Math.max(0, v.length - cap * 2)} entries`);
  return out;
}

function parseHistory(v: unknown, catalog: Catalog, now: number, problems: string[]): PlayRecord[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) {
    problems.push('history is not a list');
    return [];
  }
  const out: PlayRecord[] = [];
  let dropped = 0;
  for (const raw of v.slice(-HISTORY_CAP)) {
    if (!isObject(raw)) {
      dropped++;
      continue;
    }
    const levelId = own(raw, 'levelId'), reason = own(raw, 'reason'), solved = own(raw, 'solved');
    const seconds = own(raw, 'seconds'), hints = own(raw, 'hints'), endedAt = own(raw, 'endedAt');
    if (typeof levelId !== 'string' || !catalog.has(levelId) || catalog.dailyIds.has(levelId) || typeof reason !== 'string' || !REASONS.has(reason)
      || typeof solved !== 'boolean' || !isSeconds(seconds) || !isCount(hints, 10_000)
      || typeof endedAt !== 'number' || !Number.isFinite(endedAt) || endedAt < 0 || endedAt > now) {
      dropped++;
      continue;
    }
    out.push({ levelId, reason: reason as NextReason, solved, seconds, hints, endedAt });
  }
  if (dropped > 0) problems.push(`history: dropped ${dropped} records`);
  return out;
}

function parseCells(v: unknown, w: number, h: number): Coord[] | null {
  if (!Array.isArray(v) || v.length > w * h) return null;
  const out: Coord[] = [];
  for (const p of v) {
    if (!Array.isArray(p) || p.length !== 2 || !isCount(p[0], h - 1) || !isCount(p[1], w - 1)) return null;
    out.push([p[0], p[1]]);
  }
  return out;
}

/**
 * Hint X groups: a list of `{ cells, technique, because }`. Every cell a path tile outside the
 * answer and in one group only; 1 to `HINT_CROSS_MAX` cells a group; `because` cells on the
 * board; the technique a known id, or `wrong` with a single cell (a lifted wrong firefly's
 * tile). Any problem drops every group.
 */
function parseCrossed(v: unknown, board: Board, solution: ReadonlySet<number>, problems: string[]): CrossGroup[] {
  const n = board.w * board.h;
  if (!Array.isArray(v) || v.length > n) {
    problems.push('current.crossed is malformed; dropped');
    return [];
  }
  const out: CrossGroup[] = [];
  const seen = new Set<number>();
  for (const raw of v) {
    const cellsRaw = isObject(raw) ? parseCells(own(raw, 'cells'), board.w, board.h) : null;
    const becauseRaw = isObject(raw) ? parseCells(own(raw, 'because'), board.w, board.h) : null;
    const technique = isObject(raw) ? own(raw, 'technique') : undefined;
    // `wrong` marks one lifted wrong firefly's tile, so it is always a single cell.
    if (!cellsRaw || !becauseRaw || !isTechnique(technique) || cellsRaw.length === 0 || cellsRaw.length > HINT_CROSS_MAX
      || (technique === 'wrong' && cellsRaw.length !== 1)) {
      problems.push('current.crossed: a group is malformed; dropped');
      return [];
    }
    const cells = cellsRaw.map((c) => cellIndex(board, c));
    // A tile in an earlier group or twice in this one: `Play` would refuse it, so refuse it here.
    if (new Set(cells).size !== cells.length || cells.some((c) => board.kind[c] !== 'path' || solution.has(c) || seen.has(c))) {
      problems.push('current.crossed: a hint X is not a free tile outside the answer; dropped');
      return [];
    }
    for (const c of cells) seen.add(c);
    out.push({ cells, technique, because: [...new Set(becauseRaw.map((c) => cellIndex(board, c)))] });
  }
  return out;
}

/** A board saved as a replay must be of a garden already grown (an edited save could say otherwise). */
function replayOfGrown(c: CurrentPlay | null, solved: ReadonlySet<string>, problems: string[]): CurrentPlay | null {
  if (c && c.reason === 'replay' && !solved.has(c.levelId)) {
    problems.push('current: a replay of a garden not grown; dropped');
    return null;
  }
  return c;
}

/**
 * A saved board. The `daily` slot holds only a daily garden, with reason `daily`; `current` and
 * `parked` never hold one (a daily is never played as a path garden, nor the other way round).
 */
function parseCurrent(v: unknown, catalog: Catalog, problems: string[], slot: 'current' | 'daily' = 'current'): CurrentPlay | null {
  if (v === undefined || v === null) return null;
  if (!isObject(v)) {
    problems.push(`${slot} is not an object`);
    return null;
  }
  const levelId = own(v, 'levelId'), reason = own(v, 'reason');
  const fits = slot === 'daily'
    ? typeof levelId === 'string' && catalog.dailyIds.has(levelId) && reason === 'daily'
    : typeof levelId === 'string' && catalog.has(levelId) && !catalog.dailyIds.has(levelId) && typeof reason === 'string' && REASONS.has(reason);
  if (!fits || typeof levelId !== 'string') {
    problems.push(`${slot}: unknown level or reason`);
    return null;
  }
  const key = own(v, 'key');
  if (key !== catalog.levelKey(levelId)) {
    problems.push(`${slot}: the level changed since this save (or the save predates fingerprints); dropped`);
    return null;
  }
  const board = catalog.board(levelId);
  const solution = catalog.solution(levelId);

  // Locked hint cells: each must be part of the unique answer, or the whole set is dropped
  // (a corrupt save must never lock a wrong cell; dropping only loses a paid hint's marker).
  let locked: number[] = [];
  const lockedCoords = parseCells(own(v, 'locked') ?? [], board.w, board.h);
  if (lockedCoords) {
    const cells = [...new Set(lockedCoords.map((c) => cellIndex(board, c)))];
    // A lantern is part of the answer but is never a hint firefly (it would also steal a jar slot).
    if (cells.every((c) => solution.has(c) && !board.lantern[c])) locked = cells;
    else problems.push('current.locked: a cell is not a placeable answer cell; dropped');
  } else problems.push('current.locked is malformed; dropped');

  // Hint X marks: path cells outside the answer, each group at most a hint's worth with a known
  // technique; otherwise every group is dropped (a hint X on an answer tile would mislead the
  // player and the next hint's grader alike).
  const crossed = parseCrossed(own(v, 'crossed') ?? [], board, solution, problems);
  const crossedSet = new Set(crossed.flatMap((g) => g.cells));

  // Player fireflies: path cells, not lanterns, not locked, not a hint X; otherwise the whole set is dropped.
  let placed: number[] = [];
  const lockedSet = new Set(locked);
  const placedCoords = parseCells(own(v, 'placed') ?? [], board.w, board.h);
  if (placedCoords) {
    const cells = [...new Set(placedCoords.map((c) => cellIndex(board, c)))];
    const lanterns = board.lanterns.filter((l) => solution.has(l)).length;
    const jarSize = solution.size - lanterns;
    if (!cells.every((c) => canPlace(board, c, lockedSet) && !crossedSet.has(c))) problems.push('current.placed: a cell cannot hold a firefly; dropped');
    else if (cells.length + locked.length > jarSize) problems.push('current.placed: more fireflies than the jar holds; dropped');
    else placed = cells;
  } else problems.push('current.placed is malformed; dropped');

  // The player's X marks: free tiles only (not a firefly, lantern or hint X); otherwise all are dropped.
  let marks: number[] = [];
  const placedSet = new Set(placed);
  const markCoords = parseCells(own(v, 'marks') ?? [], board.w, board.h);
  if (markCoords) {
    const cells = [...new Set(markCoords.map((c) => cellIndex(board, c)))];
    if (cells.every((c) => canPlace(board, c, lockedSet) && !crossedSet.has(c) && !placedSet.has(c))) marks = cells;
    else problems.push('current.marks: a cell cannot hold an X; dropped');
  } else problems.push('current.marks is malformed; dropped');

  const count = (k: string) => {
    const n = own(v, k);
    if (isCount(n, 100_000)) return n;
    if (n !== undefined) problems.push(`current.${k} is not a count; reset`);
    return 0;
  };
  const seconds = own(v, 'seconds');
  return {
    levelId, key, reason: reason as NextReason, placed, locked, crossed, marks,
    seconds: isSeconds(seconds) ? Math.floor(seconds) : 0,
    placements: count('placements'), undos: count('undos'), restarts: count('restarts'), hints: count('hints'),
    priorHints: count('priorHints'),
  };
}

function parseSettings(v: unknown, problems: string[]): Settings {
  if (v === undefined) return DEFAULT_SETTINGS;
  if (!isObject(v)) {
    problems.push('settings is not an object');
    return DEFAULT_SETTINGS;
  }
  const sound = own(v, 'sound'), motion = own(v, 'motion'), vibration = own(v, 'vibration');
  return {
    sound: typeof sound === 'boolean' ? sound : DEFAULT_SETTINGS.sound,
    motion: motion === 'device' || motion === 'on' || motion === 'off' ? motion : DEFAULT_SETTINGS.motion,
    // Saves from before the setting existed have none: on, the default.
    vibration: typeof vibration === 'boolean' ? vibration : DEFAULT_SETTINGS.vibration,
  };
}

/**
 * Read a save. `raw` is whatever storage returned (untrusted). `freshId` makes
 * a new install id when the stored one is malformed: progress is kept, only
 * the analytics identity starts over.
 */
export function parseSave(raw: string | null, catalog: Catalog, now: number, freshId: () => string): ParsedSave {
  if (raw === null || raw === '') return { data: null, problems: [] };
  if (raw.length > MAX_SAVE_CHARS) return { data: null, problems: [`save is ${raw.length} characters, over the ${MAX_SAVE_CHARS} limit`] };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    // Unreadable is a valid outcome for untrusted input: report it and start fresh.
    return { data: null, problems: ['save is not valid JSON'] };
  }
  if (!isObject(json)) return { data: null, problems: ['save is not an object'] };
  const version = own(json, 'v');
  // Never String() an untrusted object: {"toString":1} would throw and break "never throws".
  const shown = typeof version === 'number' || typeof version === 'string' ? String(version).slice(0, 20) : typeof version;
  if (version !== SAVE_VERSION) return { data: null, unknownVersion: true, problems: [`unknown save version ${shown}`] };
  const problems: string[] = [];

  const storedInstall = own(json, 'install');
  const install = isInstallId(storedInstall) ? storedInstall : freshId();
  if (install !== storedInstall) problems.push('install id is malformed; a new one was made');

  const session = own(json, 'session');
  const coins = own(json, 'coins');
  const bank = own(json, 'bank');
  if (!isCount(session, MAX_SESSIONS)) problems.push('session is not a count; reset');
  if (!isCount(coins, MAX_COINS)) problems.push('coins out of range; reset');
  if (!isCount(bank, MAX_BANKED_HINTS)) problems.push('bank out of range; reset');

  // A daily is never recorded as solved: its day's solve is `dailyDone`.
  const solved = idSet(own(json, 'solved'), (id) => catalog.has(id) && !catalog.dailyIds.has(id), catalog.levels.size, 'solved', problems);
  let data: SaveData = {
    install,
    session: isCount(session, MAX_SESSIONS) ? session : 0,
    // A broken balance resets to zero, never to a grant.
    coins: isCount(coins, MAX_COINS) ? coins : 0,
    bank: isCount(bank, MAX_BANKED_HINTS) ? bank : 0,
    solved,
    history: parseHistory(own(json, 'history'), catalog, now, problems),
    playedReserve: idSet(own(json, 'playedReserve'), catalog.reserveIds, catalog.reserveIds.size, 'playedReserve', problems),
    quitMain: idSet(own(json, 'quitMain'), catalog.mainIds, catalog.mainIds.size, 'quitMain', problems),
    current: replayOfGrown(parseCurrent(own(json, 'current'), catalog, problems), solved, problems),
    parked: [],
    settings: parseSettings(own(json, 'settings'), problems),
    tips: new Set([...idSet(own(json, 'tips'), TIP_IDS, TIP_IDS.size, 'tips', problems)].filter(isTipId)),
    mapSeen: parseMapSeen(own(json, 'mapSeen'), catalog, solved, problems),
    worldsSeen: idSet(own(json, 'worldsSeen'), (id) => worldFinished(id, catalog, solved), CHAIN.length, 'worldsSeen', problems),
    // A leaf is only for a solved garden: a save can't grant one for a garden it never finished.
    leaves: idSet(own(json, 'leaves'), solved, solved.size, 'leaves', problems),
    giftDay: parseDay(own(json, 'giftDay'), 'giftDay', problems),
    dailyDone: parseDay(own(json, 'dailyDone'), 'dailyDone', problems),
    daily: null,
    dailyDay: null,
    planted: parseSavedPlanted(own(json, 'planted'), problems),
  };
  // A daily board is only kept with the day it was opened on (the pack repeats after 366 days).
  const dailyDay = parseDay(own(json, 'dailyDay'), 'dailyDay', problems);
  const dailyBoard = parseCurrent(own(json, 'daily'), catalog, problems, 'daily');
  if (dailyBoard && !dailyDay) problems.push('daily: no day saved with it; dropped');
  if (dailyBoard && dailyDay) data = { ...data, daily: dailyBoard, dailyDay };
  const rawParked = own(json, 'parked');
  if (rawParked !== undefined) {
    if (!Array.isArray(rawParked)) problems.push('parked is not a list');
    else {
      // Newest wins: walk from the end, keep the first copy of each level, then restore order.
      const seen = new Set<string>(data.current ? [data.current.levelId] : []);
      const parked: CurrentPlay[] = [];
      for (const raw of rawParked.slice(-MAX_PARKED).reverse()) {
        const p = parseCurrent(raw, catalog, problems);
        // A replay is never parked (its garden is grown already): one here is an edited save.
        if (!p || p.reason === 'replay' || seen.has(p.levelId) || data.solved.has(p.levelId)) continue;
        seen.add(p.levelId);
        parked.push(p);
      }
      return { data: { ...data, parked: parked.reverse() }, problems };
    }
  }
  return { data, problems };
}

/** Every island's planting: null when absent (a save from before planting), else every entry checked. */
function parseSavedPlanted(v: unknown, problems: string[]): Plantings | null {
  if (v === undefined) return null;
  return parsePlantings(v, HOMES, problems);
}

/** Which of `area`'s island spots this solved set has opened for buying (its own chapters count). */
export function plantOpen(catalog: Catalog, solved: ReadonlySet<string>, area: string) {
  return openByChapters(catalog.chapters.filter((c) => c.area === area).map((c) => c.levels), solved);
}

/**
 * Whether chain island `id` is one a world flight leaves: it has a next island, this build plays
 * chapters of its area, and `solved` finishes every one of them.
 */
export function worldFinished(id: string, catalog: Catalog, solved: ReadonlySet<string>): boolean {
  const n = CHAIN.findIndex((c) => c.island.id === id);
  const island = CHAIN[n];
  if (!island || island.mystery || !CHAIN[n + 1]) return false;
  return areaFinished(island.island.area, catalog, solved);
}

/** Every garden of `area` is solved (an area this build plays no chapters of is never finished). */
export function areaFinished(area: string, catalog: Catalog, solved: ReadonlySet<string>): boolean {
  const chapters = catalog.chapters.filter((c) => c.area === area);
  return chapters.length > 0 && chapters.every((c) => c.levels.every((l) => solved.has(l)));
}

/** Chapters the map has shown finished: known chapter ids only, each finished by this save's own solved set. */
function parseMapSeen(v: unknown, catalog: Catalog, solved: ReadonlySet<string>, problems: string[]): Set<string> {
  const known = new Set(catalog.chapters.map((c) => c.id));
  const seen = idSet(v, known, known.size, 'mapSeen', problems);
  for (const c of catalog.chapters) {
    if (seen.has(c.id) && !c.levels.every((l) => solved.has(l))) {
      seen.delete(c.id);
      problems.push(`mapSeen: ${c.id} is not finished; dropped`);
    }
  }
  return seen;
}

/** Serialize a save. Only schema fields are written, so nothing else can ride along. */
export function serializeSave(d: SaveData, catalog: Catalog): string {
  const cur = d.current;
  const coords = (cells: readonly number[], id: string) => {
    const b = catalog.board(id);
    return cells.map((c) => cellCoord(b, c));
  };
  const play = (p: CurrentPlay) => ({
    levelId: p.levelId, key: p.key, reason: p.reason,
    placed: coords(p.placed, p.levelId), locked: coords(p.locked, p.levelId),
    crossed: p.crossed.map((g) => ({ cells: coords(g.cells, p.levelId), technique: g.technique, because: coords(g.because, p.levelId) })),
    marks: coords(p.marks, p.levelId),
    seconds: p.seconds, placements: p.placements, undos: p.undos, restarts: p.restarts, hints: p.hints,
    priorHints: p.priorHints,
  });
  return JSON.stringify({
    v: SAVE_VERSION,
    install: d.install,
    session: d.session,
    coins: d.coins,
    bank: d.bank,
    solved: [...d.solved],
    history: d.history.slice(-HISTORY_CAP).map((h) => ({
      levelId: h.levelId, reason: h.reason, solved: h.solved, seconds: h.seconds, hints: h.hints, endedAt: h.endedAt,
    })),
    playedReserve: [...d.playedReserve],
    quitMain: [...d.quitMain],
    current: cur && play(cur),
    parked: d.parked.slice(-MAX_PARKED).map(play),
    settings: { sound: d.settings.sound, motion: d.settings.motion, vibration: d.settings.vibration },
    tips: [...d.tips],
    mapSeen: [...d.mapSeen],
    worldsSeen: [...d.worldsSeen],
    leaves: [...d.leaves],
    ...(d.giftDay !== null ? { giftDay: d.giftDay } : {}),
    ...(d.dailyDone !== null ? { dailyDone: d.dailyDone } : {}),
    ...(d.daily !== null && d.dailyDay !== null ? { daily: play(d.daily), dailyDay: d.dailyDay } : {}),
    ...(d.planted !== null ? { planted: serializePlantings(d.planted, HOMES) } : {}),
  });
}

/** A saved day (`YYYY-MM-DD`, a real date): absent is null, anything else is dropped with a problem. */
function parseDay(v: unknown, field: string, problems: string[]): Day | null {
  if (v === undefined) return null;
  if (isDay(v)) return v;
  problems.push(`${field} is not a day; dropped`);
  return null;
}

/** A fresh random install id: 32 hex characters from a caller-supplied random source. */
export function newInstallId(randomBytes: (n: number) => Uint8Array): string {
  return [...randomBytes(16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
