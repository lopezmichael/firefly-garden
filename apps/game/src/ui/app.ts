import { hintCell, hintStep, PLAYER_CONFIG } from '@firefly/core';
import type { Evaluation, NextLevel, Transform } from '@firefly/core';
import { AudioEngine } from '../audio/engine.ts';
import type { AudioState, Voice } from '../audio/engine.ts';
import type { HapticKind, Platform, TestPlatform } from '../platform/index.ts';
import type { Catalog } from '../state/catalog.ts';
import { EVENT_LOG_KEY, EventLog, parseEventLog } from '../state/events.ts';
import type { EventBody } from '../state/events.ts';
import { Play } from '../state/play.ts';
import type { ShownHint } from '../state/play.ts';
import { DEFAULT_SETTINGS, MAX_PARKED, MAX_SAVE_CHARS, newInstallId, parseSave, SAVE_KEY, serializeSave } from '../state/save.ts';
import type { CurrentPlay, MotionSetting, SaveData, Settings } from '../state/save.ts';
import { Session } from '../state/session.ts';
import { cuesFor } from '../state/cues.ts';
import type { Cue, Move } from '../state/cues.ts';
import { describeCell } from '../state/describe.ts';
import { boardStatus, completeLine, completeTitle, finishedStatus, gardenHeading, FIRST_GARDEN, introStatus, noticeStatus, opensUntouched } from '../state/status.ts';
import type { Notice, StatusText } from '../state/status.ts';
import { conflictWords, crossTipDue } from '../state/teach.ts';
import type { TipId } from '../state/teach.ts';
import { Wallet } from '../state/wallet.ts';
import { CODE_MESSAGES, readGardenCode, writeGardenCode } from '../state/gardenCode.ts';
import { browserCodec } from './deflate.ts';
import type { CodeCheck } from './sheets.ts';
import { BoardView } from '../view/board.ts';
import { CELEBRATION } from '../view/art/geometry.ts';
import { bandFor, canonicalCell, displayCell, displayDims, keepOrTurn, keyAction, orientFor, stepFocus } from '../view/layout.ts';
import type { Palette } from '../view/theme.ts';
import { cancelFlights, fly, FLIGHT_MS, release, RELEASE_MS } from './flight.ts';
import { PlayScreen } from './screen.ts';
import { HintSheet, SettingsSheet } from './sheets.ts';
import { unlockToShow } from '../state/mapProgress.ts';
import { MapScreen, MOVE_MS } from './map.ts';
import { ChapterCard } from './chapter.ts';
import { Journal } from './journal.ts';
import { HomeScreen } from './home.ts';
import { homeWords } from '../state/home.ts';
import type { HomeStart } from '../state/home.ts';
import { difficultyOf } from '../state/difficulty.ts';
import { gardenSketch, journalPages, openingPage } from '../state/journal.ts';
import { chapterFinishedBy, chapterLine, chapterTotals, formatDuration } from '../state/chapters.ts';
import type { BedView } from './map.ts';

/**
 * The game controller: loads and validates saved progress, picks the next
 * level with the policy, runs a play, pays for hints, credits solves,
 * waits for a tap to move on, saves after every change and logs every analytics event.
 */

/** A return after this long hidden starts a new analytics session. */
const SESSION_BREAK_MS = 30 * 60_000;
/** Saves are batched this long after a change (and flushed when the tab hides). */
const SAVE_DELAY_MS = 300;

/** Which voice each cue plays (placeholder sounds; the voices live in audio/engine.ts). */
const VOICE: { readonly [K in Cue['kind']]: Voice } = {
  place: 'place', hint: 'hint', lift: 'lift', bush: 'bush', conflict: 'conflict', solve: 'solve', empty: 'empty',
};

/** The parts of a play a save keeps (validated again by `parseSave` on the way back in). */
function boardOf(p: Play): Omit<CurrentPlay, 'levelId' | 'key' | 'reason'> {
  return {
    placed: [...p.placed], locked: [...p.locked], marks: [...p.marks], seconds: p.seconds,
    crossed: p.crossGroups.map((g) => ({ cells: [...g.cells], technique: g.technique, because: [...g.because] })),
    placements: p.placements, undos: p.undos, restarts: p.restarts, hints: p.hints, priorHints: p.priorHints,
  };
}

/** What the end-to-end tests read and drive (built only with `--mode e2e`). */
export interface E2EHooks {
  level(): {
    id: string; transform: Transform; w: number; h: number; placed: number[]; locked: number[];
    /** Hint X marks and the player's own X marks. */
    crossed: number[]; marks: number[];
    /** Tiles a player can tap (paths, lanterns excluded), and hints this play has used. */
    paths: number[]; hints: number;
    /** The answer's cells the player places (lanterns excluded). */
    answer: number[];
    canUndo: boolean; seconds: number; solved: boolean; remaining: number; notice: string | null; focus: number | null;
  } | null;
  cellPoint(cell: number): { x: number; y: number } | null;
  /** What the next hint would be (its kind), without buying it. */
  peekHint(): string | null;
  wallet(): { coins: number; bank: number };
  tips(): string[];
  audio(): AudioState;
  setStatus(s: StatusText): void;
  refresh(): void;
  /** Open a garden directly (perf checks on the largest boards). */
  openLevel(id: string): void;
  frames(): { count: number; ms: number };
  /** The analytics events logged so far (copies). */
  events(): Record<string, unknown>[];
  /** Each chapter's level ids, in order. */
  chapters(): string[][];
  /** Render every voice offline: its peak and RMS level (each voice must sound, and never clip). */
  voices(): Promise<Record<string, { peak: number; rms: number }>>;
  /** Record these gardens as solved (to reach a chapter's last garden quickly), and save. */
  markSolved(ids: string[]): void;
  isSolved(id: string): boolean;
  /** Frames the home screen's garden has drawn (it draws none while still). */
  homeFrames(): number;
  platform: TestPlatform;
}

interface Stored {
  readonly save: SaveData | null;
  readonly install: string;
  readonly events: ReturnType<typeof parseEventLog>;
}

export class GameApp {
  private readonly screen: PlayScreen;
  private readonly hintSheet = new HintSheet();
  private readonly settingsSheet: SettingsSheet;
  private readonly mapScreen: MapScreen;
  private readonly homeScreen: HomeScreen;
  /** The saved board as the game opened, resumed when the home screen's button is pressed. */
  private launchSave: CurrentPlay | null = null;
  /** Boards of levels left unsolved, kept so their retry resumes them (newest last). */
  private parked: CurrentPlay[] = [];
  private board!: BoardView;
  private session!: Session;
  private wallet!: Wallet;
  private log!: EventLog;
  private install = '';
  private settings: Settings = DEFAULT_SETTINGS;
  private play: Play | null = null;
  private current: NextLevel | null = null;
  private attempt = 1;
  private transform: Transform = 'identity';
  private notice: Notice | null = null;
  /** The untouched board's opening line (first garden, or a chapter's debut), or null. */
  private opening: StatusText | null = null;
  /** When (Date.now()) the current garden was solved, until the player moves on (for `continue`). */
  private solvedAt: number | null = null;
  private readonly journal = new Journal();
  private readonly chapterCard = new ChapterCard(() => void this.startNextChapter(), () => void this.doubleChapterBonus());
  /** The solve just finished this chapter (index): Next becomes Finish the chapter. */
  private chapterMoment: number | null = null;
  /** Bumped by anything that cuts the chapter sequence short (a new level, the map closing). */
  private chapterRun = 0;
  /** The board shrinking into its stop (tap 1); cancelled if the sequence is cut short. */
  private boardMove: Animation | null = null;
  /** Lights the solved garden's dash if no released firefly landed on it (a cut-short celebration). */
  private progressTimer: ReturnType<typeof setTimeout> | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  /** A garden code's save, checked and waiting for the player's yes. */
  private pendingCode: SaveData | null = null;
  /** Set once a garden code is being written over this garden: nothing else may save over it. */
  private replacing = false;
  /** Visible time in the current analytics session (hidden stretches excluded). */
  private sessionVisibleMs = 0;
  private visibleSince: number | null = null;
  private hiddenAt: number | null = null;
  /** True while a rewarded ad plays: the board, moves, hints and the level clock all wait. */
  private adShowing = false;
  private boardArea = { w: 0, h: 0 };
  private readonly audio = new AudioEngine();
  /** One-time tips already shown (saved). */
  private tips = new Set<TipId>();
  /** Keyboard focus as a canonical cell, and whether its ring shows (only after keyboard use). */
  private focusCell: number | null = null;
  private focusRing = false;
  /** A landing sound waiting for its firefly to arrive; cancelled by the next move or level. */
  private cueTimer: ReturnType<typeof setTimeout> | null = null;
  /** Chapters the map has already shown finished (its one-time unlock flight played). */
  private mapSeen: ReadonlySet<string> = new Set();
  private readonly clock = { now: () => performance.now() };
  private readonly wallClock = { now: () => Date.now() };
  private readonly reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(
    private readonly host: HTMLElement,
    private readonly catalog: Catalog,
    private readonly platform: Platform,
    private readonly palette: Palette,
  ) {
    this.screen = new PlayScreen({
      undo: () => this.undo(),
      reset: () => this.move('reset', () => {
        if (this.play && this.play.placed.size + this.play.marks.size > 0) {
          this.play.reset();
          this.notice = { kind: 'reset' };
        }
      }),
      hint: () => void this.hint(),
      next: () => {
        if (this.chapterMoment !== null) {
          void this.finishChapter(this.chapterMoment);
          return;
        }
        this.logContinue('next');
        this.advance();
      },
      settings: () => this.openSettings(),
      map: () => this.openMap(),
    }, palette);
    this.mapScreen = new MapScreen({
      continue: () => this.leaveMap(),
      settings: () => this.openSettings(),
      journal: () => this.openJournal(),
      home: () => this.goHome(),
      chapter: (i) => this.openJournal(i),
    }, palette);
    this.homeScreen = new HomeScreen({
      go: () => this.leaveHome(),
      settings: () => this.openSettings(),
      journal: () => this.openJournal(),
    }, palette);
    this.journal.onPlay = (id) => this.replay(id);
    this.journal.onClose = () => {
      if (this.homeScreen.isOpen) this.releaseGuard();
      this.mapScreen.root.inert = false;
      this.homeScreen.root.inert = false;
    };
    this.settingsSheet = new SettingsSheet({
      sound: (on) => this.setSound(on),
      motion: (m) => this.setMotion(m),
      vibration: (on) => this.setVibration(on),
      copyLog: () => this.copyLog(),
      copyCode: () => this.copyCode(),
      checkCode: (text) => this.checkCode(text),
      useCode: () => this.useCode(),
      forgetCode: () => { this.pendingCode = null; },
    });
    this.settingsSheet.onClose = () => {
      if (this.homeScreen.isOpen) this.releaseGuard();
      this.resumeClock();
    };
  }

  async start(): Promise<void> {
    const stored = await this.loadStored();
    this.restoreState(stored);
    this.host.replaceChildren(this.screen.root);
    this.screen.root.append(this.mapScreen.root, this.homeScreen.root, this.chapterCard.root, this.journal.root, this.hintSheet.backdrop, this.settingsSheet.backdrop);
    const behind = () => [...this.screen.root.children].filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c !== this.hintSheet.backdrop && c !== this.settingsSheet.backdrop);
    this.hintSheet.background = behind;
    this.settingsSheet.background = behind;
    this.updateBand();
    this.board = await BoardView.create(this.screen.boardHost, {
      palette: this.palette,
      reducedMotion: this.reducedMotion(),
      onTap: (cell) => this.tap(cell),
      onHold: (cell) => this.tap(cell, false, true),
      onPaint: (cell, on) => this.paint(cell, on),
      onRelease: (from, gold, phase, cellPx) => this.releaseToTrack(from, gold, phase, cellPx),
    });
    this.applyMotion();
    this.reducedQuery.addEventListener('change', () => this.applyMotion());
    // Sound starts on the first gesture (autoplay policy); muted by the setting, a hidden tab or an ad.
    // pointerdown is a gesture only for a mouse: touch activates on pointerup/touchend/click, and
    // WebKit (iOS) unlocks audio only from touchend or click. Listen to all; unlock is idempotent.
    const unlock = () => this.audio.unlock();
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, unlock, true);
    this.audio.setMuted('setting', !this.settings.sound);
    this.audio.setMuted('hidden', document.hidden);
    this.setupKeyboard();
    window.addEventListener('popstate', () => this.onPop());
    if (import.meta.env.DEV) this.fpsMeter();
    new ResizeObserver(() => this.layout()).observe(this.screen.boardHost);
    window.addEventListener('resize', () => this.updateBand());
    document.addEventListener('visibilitychange', () => this.visibility());
    window.addEventListener('pagehide', () => this.flushSave());

    this.startSessionClock();
    this.emit({ type: 'session_start', platform: this.platform.name, coins: this.wallet.coins });

    // Launch: every player opens on the home screen (Michael, 2026-11-28); its button carries on.
    this.launchSave = stored.save?.current ?? null;
    this.showHome();
    // Write back at once, so storage holds the validated version, not whatever was loaded.
    this.scheduleSave();
  }

  // ---------------------------------------------------------------- storage

  private async loadStored(): Promise<Stored> {
    const now = Date.now();
    // Adapters must never reject, but a failing one must not stop the garden opening: treat it as empty.
    const load = (key: string) => this.platform.load(key).catch(() => null);
    const [rawSave, rawEvents] = await Promise.all([load(SAVE_KEY), load(EVENT_LOG_KEY)]);
    const freshId = () => newInstallId((n) => crypto.getRandomValues(new Uint8Array(n)));
    const parsed = parseSave(rawSave, this.catalog, now, freshId);
    // Problems mean a corrupt or edited save; the parser already fell back safely.
    if (parsed.problems.length > 0) console.warn('Saved progress had problems:', parsed.problems);
    // A save this build can't use is kept aside before this build starts fresh over it, so a
    // player's progress is never silently overwritten. One slot: a save from another version always
    // takes it; an unreadable one only if the slot is empty, so junk never replaces a real backup.
    // Empty and oversized ones aren't copied (they would only fill storage).
    const backupKey = `${SAVE_KEY}-backup`;
    if (parsed.data === null && rawSave && rawSave.length <= MAX_SAVE_CHARS
      && (parsed.unknownVersion || !(await load(backupKey)))) {
      await this.platform.save(backupKey, rawSave).catch(() => undefined);
    }
    const install = parsed.data?.install ?? freshId();
    return { save: parsed.data, install, events: parseEventLog(rawEvents, new Set(this.catalog.levels.keys()), install) };
  }

  private restoreState({ save, install, events }: Stored): void {
    this.install = install;
    this.settings = save?.settings ?? DEFAULT_SETTINGS;
    this.tips = new Set(save?.tips ?? []);
    this.mapSeen = save?.mapSeen ?? new Set();
    this.parked = [...(save?.parked ?? [])];
    this.log = new EventLog(this.install, (save?.session ?? 0) + 1, new Set(this.catalog.levels.keys()), this.wallClock, events.events);
    this.log.dropped = events.dropped;
    this.session = new Session(this.catalog, save && {
      solved: save.solved, history: save.history, playedReserve: save.playedReserve, quitMain: save.quitMain,
    });
    this.wallet = new Wallet(save && { coins: save.coins, bank: save.bank }, {
      coins: (delta, balance, why) => this.emit({ type: 'coins', delta, balance, why }),
    });
  }

  private snapshot(): SaveData {
    const p = this.play;
    const current: CurrentPlay | null = p && this.current && !p.solved
      ? {
        levelId: this.current.id, key: this.catalog.levelKey(this.current.id), reason: this.current.reason,
        ...boardOf(p),
      }
      // The home screen is open over a saved board it hasn't resumed yet: keep it saved.
      : this.launchSave;
    const pr = this.session.progress;
    return {
      install: this.install, session: this.log.session, coins: this.wallet.coins, bank: this.wallet.bank,
      solved: pr.solved, history: pr.history, playedReserve: pr.playedReserve, quitMain: pr.quitMain,
      current, parked: this.parked, settings: this.settings, tips: this.tips, mapSeen: this.mapSeen,
    };
  }

  private scheduleSave(): void {
    if (this.saveTimer !== null || this.replacing) return;
    this.saveTimer = setTimeout(() => this.flushSave(), SAVE_DELAY_MS);
  }

  private flushSave(): void {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (this.replacing) return;
    void this.platform.save(SAVE_KEY, serializeSave(this.snapshot(), this.catalog));
    void this.platform.save(EVENT_LOG_KEY, this.log.serialize());
  }

  private emit(body: EventBody): void {
    // A refused event is a bug in how we build it; the log counts it and the play log shows it.
    if (!this.log.log(body)) console.warn('Analytics event refused by the schema:', body.type);
  }

  // ---------------------------------------------------------------- lifecycle

  private startSessionClock(): void {
    this.sessionVisibleMs = 0;
    this.visibleSince = document.hidden ? null : Date.now();
  }

  /** Visible seconds in this session so far (what `session_end.seconds` reports). */
  private sessionSeconds(): number {
    const live = this.visibleSince === null ? 0 : Date.now() - this.visibleSince;
    return Math.min(7 * 86_400 - 1, Math.max(0, Math.round((this.sessionVisibleMs + live) / 1000)));
  }

  private visibility(): void {
    this.audio.setMuted('hidden', document.hidden);
    if (document.hidden) {
      this.play?.pause();
      this.hiddenAt = Date.now();
      this.emit({ type: 'session_end', seconds: this.sessionSeconds() });
      if (this.visibleSince !== null) this.sessionVisibleMs += Date.now() - this.visibleSince;
      this.visibleSince = null;
      this.flushSave();
      return;
    }
    if (this.hiddenAt !== null && Date.now() - this.hiddenAt >= SESSION_BREAK_MS) {
      this.log.session++;
      this.startSessionClock();
      this.emit({ type: 'session_start', platform: this.platform.name, coins: this.wallet.coins });
      this.scheduleSave();
    } else {
      this.visibleSince = Date.now();
    }
    this.hiddenAt = null;
    // A still board stopped drawing; the browser may have dropped its canvas while hidden.
    this.board.redraw();
    this.resumeClock();
  }

  /** The level clock runs only while the board is visible and no sheet is open. */
  private resumeClock(): void {
    if (this.play && !this.play.solved && !document.hidden && !this.blocked()) this.play.resume();
  }

  /** A sheet or an ad is in front of the board: no taps, moves, hints or clock. */
  private blocked(): boolean {
    return this.adShowing || this.hintSheet.isOpen || this.settingsSheet.isOpen || this.mapScreen.isOpen || this.homeScreen.isOpen;
  }

  private reducedMotion(): boolean {
    return this.settings.motion === 'on' || (this.settings.motion === 'device' && this.reducedQuery.matches);
  }

  private applyMotion(): void {
    const reduced = this.reducedMotion();
    this.board.setReducedMotion(reduced);
    this.screen.setReducedMotion(reduced);
    this.mapScreen.setMotion(!reduced);
    this.homeScreen.setMotion(!reduced);
    this.journal.setMotion(!reduced);
  }

  private setVibration(on: boolean): void {
    this.settings = { ...this.settings, vibration: on };
    // A taste of it when turned on, so the player knows what they chose.
    if (on) this.buzz('light');
    this.scheduleSave();
  }

  /** A buzz, where the device has one and the player wants it (never under an ad). */
  private buzz(kind: HapticKind): void {
    if (!this.settings.vibration || this.adShowing) return;
    this.platform.haptic?.(kind);
  }

  private setSound(on: boolean): void {
    this.settings = { ...this.settings, sound: on };
    this.audio.setMuted('setting', !on);
    this.scheduleSave();
  }

  private setMotion(m: MotionSetting): void {
    this.settings = { ...this.settings, motion: m };
    this.applyMotion();
    this.scheduleSave();
  }

  /** The garden journal, over the map or the home screen (only they have its button). */
  private openJournal(chapter?: number): void {
    const over = this.mapScreen.isOpen ? this.mapScreen : this.homeScreen.isOpen ? this.homeScreen : null;
    if (!over || this.journal.isOpen || this.chapterCard.isOpen || this.adShowing || this.settingsSheet.isOpen) return;
    const pages = journalPages(this.catalog.chapters, (id) => this.session.isSolved(id), this.session.progress.history,
      (id) => this.catalog.levels.get(id)?.tier ?? 1);
    // Open first, so the journal records the book button as where focus returns; then the map goes inert.
    const start = chapter !== undefined && pages[chapter] && pages[chapter].state !== 'dark' ? chapter : openingPage(pages);
    this.journal.open(pages, start, (id) => (this.session.isSolved(id) ? gardenSketch(this.catalog.board(id), this.catalog.solution(id)) : null));
    // Back closes the journal, even over the home screen (which otherwise holds no guard).
    this.guardBack();
    over.root.inert = true;
  }

  private openSettings(): void {
    if (this.adShowing || this.hintSheet.isOpen || this.settingsSheet.isOpen) return;
    this.play?.pause();
    const s = this.log.summary();
    this.settingsSheet.open({ sound: this.settings.sound, motion: this.settings.motion,
      vibration: this.platform.haptic ? this.settings.vibration : null, played: s.played, solved: s.solved, hints: s.hints,
      canCarry: this.session.progress.history.length > 0 || this.session.progress.solved.size > 0,
      codes: browserCodec.supported });
    // Back closes the sheet, even over the home screen (which otherwise holds no guard).
    this.guardBack();
  }

  private async copyLog(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(this.log.serialize());
      return true;
    } catch (err) {
      // Clipboard can be refused (permissions, insecure context): tell the player, keep the log.
      console.warn('Copy failed:', err);
      return false;
    }
  }

  // ---------------------------------------------------------------- garden code

  private async copyCode(): Promise<{ code: string; copied: boolean } | null> {
    let code: string;
    try {
      code = await writeGardenCode(this.snapshot(), this.catalog, browserCodec);
    } catch (err) {
      // No CompressionStream (an old browser): say so on the button rather than fail silently.
      console.warn('Garden code failed:', err);
      return null;
    }
    try {
      await navigator.clipboard.writeText(code);
      return { code, copied: true };
    } catch {
      // Refused (a portal's frame, permissions): the sheet shows the code to copy by hand.
      return { code, copied: false };
    }
  }

  private async checkCode(text: string): Promise<CodeCheck> {
    this.pendingCode = null;
    const device = { install: this.install, session: this.log.session, settings: this.settings };
    const r = await readGardenCode(text, this.catalog, Date.now(), device, browserCodec);
    if (!r.ok) return { ok: false, message: CODE_MESSAGES[r.why] };
    // Problems mean parts of the code were dropped (a level this build doesn't have); the rest is safe to use.
    if (r.problems.length > 0) console.warn('Garden code had problems:', r.problems);
    this.pendingCode = r.save;
    return {
      ok: true,
      here: { solved: this.session.progress.solved.size, coins: this.wallet.coins },
      there: { solved: r.save.solved.size, coins: r.save.coins },
    };
  }

  /**
   * Write the code's garden over this one and reload: the game then opens it through the same
   * validated load path as any save, with no half-replaced state in memory.
   */
  private async useCode(): Promise<boolean> {
    const save = this.pendingCode;
    if (!save || this.replacing) return false;
    this.replacing = true;
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const load = (key: string) => this.platform.load(key).catch(() => null);
    const raw = serializeSave(save, this.catalog);
    // A player's garden is never silently lost: this one goes to the backup slot first (the same
    // slot a save from another version is kept in), so a wrong code can still be recovered.
    await this.platform.save(`${SAVE_KEY}-backup`, serializeSave(this.snapshot(), this.catalog)).catch(() => undefined);
    // The play log stays this device's; write it out so nothing logged so far is lost. (The
    // reload's own session_end is dropped: nothing may save once replacing.)
    await this.platform.save(EVENT_LOG_KEY, this.log.serialize()).catch(() => undefined);
    await this.platform.save(SAVE_KEY, raw).catch(() => undefined);
    // Storage can refuse quietly (full, private mode): reload only once the new garden is really there.
    if ((await load(SAVE_KEY)) !== raw) {
      this.replacing = false;
      this.scheduleSave();
      return false;
    }
    window.location.reload();
    return true;
  }

  private updateBand(): void {
    this.screen.setBand(bandFor(window.innerWidth, window.innerHeight));
  }

  private layout(): void {
    const { clientWidth: w, clientHeight: h } = this.screen.boardHost;
    // Flights aim at screen positions: only a real change of the board area invalidates them.
    if (w !== this.boardArea.w || h !== this.boardArea.h) cancelFlights();
    this.boardArea = { w, h };
    if (this.play) {
      const lvl = this.play.board;
      const next = keepOrTurn(this.transform, lvl.w, lvl.h, w, h);
      if (next !== this.transform) {
        this.transform = next;
        this.board.setTransform(next);
      }
    }
    this.board.resize(w, h);
  }

  // ---------------------------------------------------------------- levels

  /**
   * The player moves on from a solved garden (Next, or the map): log how long they stayed. The
   * tap is also the one hand-off point for a portal's midgame break (Phase 3 adapter).
   */
  private logContinue(choice: 'next' | 'map'): void {
    if (this.solvedAt === null || !this.current) return;
    // Clamped to the schema's range: a clock moved back, or a card left up for days, still logs.
    const seconds = Math.min(6 * 86_400, Math.max(0, Math.round((Date.now() - this.solvedAt) / 100) / 10));
    this.solvedAt = null;
    this.emit({ type: 'continue', level: this.current.id, choice, seconds });
  }

  private advance(): void {
    const next = this.session.next(Date.now());
    if (!next) {
      this.finished();
      return;
    }
    const board = this.catalog.board(next.id);
    this.attempt = this.session.attempt(next.id);
    // A keyboard player pressed Next (focus sat on the complete card, about to hide): carry on on the board.
    const handOff = this.screen.completeHasFocus();
    this.show(next, this.unpark(next.id) ?? new Play(board, this.catalog.solution(next.id), this.clock, {}, this.rules(next.id)));
    this.emit({ type: 'level_start', level: next.id, reason: next.reason, attempt: this.attempt });
    if (handOff) this.screen.boardHost.focus({ preventScroll: true });
    this.scheduleSave();
  }

  /** Put a saved, validated play back on the board. False if it can't be (then the policy picks). */
  private resume(saved: CurrentPlay): boolean {
    let play: Play;
    try {
      play = new Play(this.catalog.board(saved.levelId), this.catalog.solution(saved.levelId), this.clock, saved, this.rules(saved.levelId));
    } catch (err) {
      // parseSave already validated every cell; a throw here is a validation bug. Start the level fresh.
      console.warn('Could not resume the saved board:', err);
      return false;
    }
    if (play.solved) return false;
    this.attempt = this.session.attempt(saved.levelId);
    this.show({ id: saved.levelId, reason: saved.reason }, play);
    return true;
  }

  /** What a play needs to know about its garden: its tier, the hardest technique a hint may use. */
  private rules(levelId: string): { tier?: number } {
    const tier = this.catalog.levels.get(levelId)?.tier;
    return tier === undefined ? {} : { tier };
  }

  /** A parked board for this level, resumed (and no longer parked); undefined if none or unusable. */
  private unpark(levelId: string): Play | undefined {
    const i = this.parked.findIndex((p) => p.levelId === levelId);
    if (i < 0) return undefined;
    const [saved] = this.parked.splice(i, 1);
    try {
      // The retry keeps the board's fireflies but starts its own counters: its level_end and
      // history describe this attempt, so breather triggers (long solve, hint streak) stay fair.
      const play = new Play(this.catalog.board(levelId), this.catalog.solution(levelId), this.clock, {
        placed: saved!.placed, locked: saved!.locked, crossed: saved!.crossed, marks: saved!.marks,
        // Its own counters start fresh, but the garden's free hints stay used.
        priorHints: saved!.priorHints + saved!.hints,
      }, this.rules(levelId));
      // A parked board can't be already solved (only edited saves get here): start fresh instead.
      return play.solved ? undefined : play;
    } catch (err) {
      // parseSave validated it; a throw is a validation bug. The retry starts fresh instead.
      console.warn('Could not resume the parked board:', err);
      return undefined;
    }
  }

  // ---------------------------------------------------------------- map

  /** Leave the board for the map. An unsolved level counts as a quit; its board is parked. */
  private openMap(): void {
    if (this.blocked()) return;
    if (this.play?.solved) this.logContinue('map');
    // Leaving for the map from a chapter's last garden skips its card; the map's own unlock flight plays.
    this.chapterMoment = null;
    cancelFlights();
    this.cancelCues();
    const play = this.play, cur = this.current;
    // Peeking at the map from an untouched board is not a quit: the board waits, unchanged.
    const untouched = play !== null && play.placements === 0 && play.undos === 0 && play.hints === 0 && play.restarts === 0;
    // A replay never waits behind the map (Continue and home go to the player's real place).
    if (play && cur && !play.solved && untouched && cur.reason !== 'replay') {
      play.pause();
      this.showMap();
      return;
    }
    if (play && cur && !play.solved && cur.reason === 'replay') {
      // A replay left unfinished is simply put down: not a quit, never parked (it's grown already).
      play.pause();
      this.platform.gameplayStop();
      this.emit({
        type: 'level_end', level: cur.id, reason: cur.reason, attempt: this.attempt, outcome: 'quit', seconds: play.seconds,
        placements: play.placements, undos: play.undos, restarts: play.restarts, hints: play.hints,
      });
      this.play = null;
      this.current = null;
    } else if (play && cur && !play.solved) {
      play.pause();
      this.platform.gameplayStop();
      const endedAt = Date.now();
      this.session.record({ levelId: cur.id, reason: cur.reason, solved: false, seconds: play.seconds, hints: play.hints, endedAt });
      this.emit({
        type: 'level_end', level: cur.id, reason: cur.reason, attempt: this.attempt, outcome: 'quit', seconds: play.seconds,
        placements: play.placements, undos: play.undos, restarts: play.restarts, hints: play.hints,
      });
      // Only main-path boards come back (as a retry); a quit detour is never served again.
      this.parked = this.parked.filter((p) => p.levelId !== cur.id);
      if (this.catalog.mainIds.has(cur.id)) {
        this.parked.push({
          levelId: cur.id, key: this.catalog.levelKey(cur.id), reason: cur.reason,
          ...boardOf(play),
        });
        this.parked = this.parked.slice(-MAX_PARKED);
      }
      this.play = null;
      this.current = null;
    }
    this.showMap();
    this.flushSave();
  }

  private showMap(opts: { holdFlight?: number } = {}): void {
    const solved = (id: string) => this.session.isSolved(id);
    const nextMain = this.catalog.mainPath.find((id) => !solved(id));
    const nextPlace = nextMain ? this.catalog.place(nextMain) : undefined;
    const beds: BedView[] = this.catalog.chapters.map((ch, i) => {
      const done = ch.levels.filter(solved).length;
      const state = done === ch.levels.length ? 'done' : nextPlace?.chapter.id === ch.id ? 'now' : 'dark';
      const waiting = this.parked.some((p) => ch.levels.includes(p.levelId));
      return { title: `Chapter ${i + 1}`, solved: done, total: ch.levels.length, state, waiting };
    });
    const chapterNo = nextPlace ? this.catalog.chapters.findIndex((c) => c.id === nextPlace.chapter.id) + 1 : 0;
    // A chapter finished since the map last showed it: one firefly flies on to the next stop.
    // The chapter card holds its chapter's flight for its Start button (`holdFlight`): not seen yet.
    const unlock = unlockToShow(this.catalog.chapters.map((c, i) => ({ id: c.id, finished: beds[i]!.state === 'done' && i !== opts.holdFlight })), this.mapSeen);
    const changed = unlock.seen.size !== this.mapSeen.size || [...unlock.seen].some((c) => !this.mapSeen.has(c));
    this.mapSeen = unlock.seen;
    if (changed) this.scheduleSave();
    for (const el of this.mapBackground()) el.inert = true;
    this.mapScreen.show({
      area: (nextPlace?.chapter ?? this.catalog.chapters[0])?.area ?? 'Garden',
      solved: this.catalog.mainPath.filter(solved).length,
      total: this.catalog.mainPath.length,
      beds,
      coins: this.wallet.coins,
      continueLabel: nextMain ? 'Continue' : 'Every garden is glowing',
      continueSub: nextPlace && nextMain ? `Garden ${this.gardenNumber(nextMain)} · Chapter ${chapterNo}` : 'More gardens are on the way',
      finished: !nextMain,
      flyFrom: unlock.from,
      motion: !this.reducedMotion(),
    });
  }

  // ---------------------------------------------------------------- chapter finished

  /**
   * Tap 1 (Finish the chapter): the solved board shrinks into its chapter's stop while the map
   * opens around it, then the chapter card settles over the map. Reduced motion: a cut.
   */
  private async finishChapter(index: number): Promise<void> {
    if (this.blocked() || this.chapterCard.isOpen) return;
    const run = ++this.chapterRun;
    this.logContinue('next');
    cancelFlights();
    this.cancelCues();
    this.screen.hideComplete();
    this.showMap({ holdFlight: index });
    // The map stays inert through both taps' moves (no Continue, no gear): only the card acts.
    this.mapScreen.root.inert = true;
    const motion = !this.reducedMotion();
    if (motion) {
      const map = this.mapScreen.root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOVE_MS, easing: 'ease-in-out' });
      await this.mapScreen.whenDrawn();
      if (run !== this.chapterRun || !this.mapScreen.isOpen) return;
      const stop = this.mapScreen.stopCenter(index);
      const host = this.screen.boardHost, r = host.getBoundingClientRect();
      if (stop && r.width > 0) {
        const dx = stop.x - (r.left + r.width / 2), dy = stop.y - (r.top + r.height / 2);
        const s = Math.max(0.08, 60 / Math.max(r.width, r.height));
        this.boardMove = host.animate(
          [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) scale(${s.toFixed(3)})`, opacity: 0.2 }],
          { duration: MOVE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
        );
      }
      await map.finished.catch(() => undefined);
      if (run !== this.chapterRun || !this.mapScreen.isOpen) return;
    }
    const chapter = this.catalog.chapters[index]!;
    const totals = chapterTotals(chapter, this.session.progress.history);
    const last = index === this.catalog.chapters.length - 1;
    const bonus = this.wallet.economy.chapterBonus ?? 0;
    // The build's last chapter ends on the ending card (moment 8): the whole build, and thanks.
    // Its figures are build-wide (the play history keeps only the most recent plays).
    const view = last
      ? {
        title: 'Every garden is glowing',
        line: `You lit all ${this.catalog.mainPath.length} gardens in this build. Thank you for playing; more gardens are on the way.`,
        stats: [
          { value: String(this.catalog.mainPath.length), label: 'gardens grown' },
          { value: String(this.catalog.chapters.length), label: 'chapters' },
          { value: String(this.wallet.coins), label: 'coins saved' },
        ] as const,
        bonus,
        doubler: this.platform.rewardedAds && bonus > 0,
        action: 'See the garden map',
      }
      : {
        title: `Chapter ${index + 1} complete`,
        line: chapterLine(chapter.id),
        stats: [
          { value: String(totals.gardens), label: 'gardens grown' },
          { value: formatDuration(totals.seconds), label: 'in the garden' },
          { value: String(totals.hints), label: 'hints used' },
        ] as const,
        bonus,
        doubler: this.platform.rewardedAds && bonus > 0,
        action: `Start chapter ${index + 2}`,
      };
    this.chapterCard.show(view);
    this.chapterIndex = index;
    this.audio.play('chapter');
    this.screen.announce(`${view.title}. ${view.line}`);
  }

  /** The chapter the open card belongs to. */
  private chapterIndex = 0;

  /**
   * Tap 2 (Start chapter N): the card folds away, a firefly flies the path to the next stop, which
   * lights, and the view zooms into it as its first garden opens. Reduced motion: cuts. After the
   * build's last chapter the card's button only shows the map.
   */
  private async startNextChapter(): Promise<void> {
    // Never while the doubler's ad plays: the next garden (and its clock) would start under it.
    if (!this.chapterCard.isOpen || this.adShowing) return;
    const run = ++this.chapterRun;
    const index = this.chapterIndex;
    this.chapterCard.hide();
    // The chapter's flight is now seen: a reload from here on never replays it.
    const unlock = unlockToShow(this.catalog.chapters.map((c) => ({ id: c.id, finished: c.levels.every((id) => this.session.isSolved(id)) })), this.mapSeen);
    this.mapSeen = unlock.seen;
    this.scheduleSave();
    if (index === this.catalog.chapters.length - 1) {
      // The build's last chapter: the finished map is where the player stays.
      this.mapScreen.root.inert = false;
      this.mapScreen.focusContinue();
      return;
    }
    this.audio.play('opens');
    await this.mapScreen.playFlight(index);
    if (run !== this.chapterRun || !this.mapScreen.isOpen) return;
    await this.mapScreen.zoomInto(index + 1);
    if (run !== this.chapterRun || !this.mapScreen.isOpen) return;
    this.leaveMap();
  }

  private leaveMap(): void {
    this.chapterRun++;
    this.boardMove?.cancel();
    this.boardMove = null;
    this.chapterCard.hide();
    this.mapScreen.root.inert = false;
    this.mapScreen.hide();
    for (const el of this.mapBackground()) el.inert = false;
    // An untouched board was left waiting behind the map: go back to it.
    if (this.play && !this.play.solved && this.current) {
      this.resumeClock();
      this.screen.focusMap();
      return;
    }
    this.advance();
    this.screen.focusMap();
  }

  /** The play screen under the map: inert while the map is open (focus and screen readers). */
  private mapBackground(): HTMLElement[] {
    return [...this.screen.root.children].filter((c): c is HTMLElement =>
      c instanceof HTMLElement && c !== this.mapScreen.root && c !== this.homeScreen.root && c !== this.chapterCard.root && c !== this.journal.root
      && c !== this.hintSheet.backdrop && c !== this.settingsSheet.backdrop);
  }

  // ---------------------------------------------------------------- home

  /** Where the home screen's button goes, and so what Pip says. */
  private homeStart(): HomeStart {
    const solved = (id: string) => this.session.isSolved(id);
    const word = (id: string) => difficultyOf(this.catalog.levels.get(id)?.tier ?? 1).word;
    const where = (id: string) => {
      const p = this.catalog.place(id);
      return p ? { chapter: this.catalog.chapters.indexOf(p.chapter) + 1, garden: this.gardenNumber(id) ?? p.index + 1 } : null;
    };
    const nextMain = this.catalog.mainPath.find((id) => !solved(id));
    // A board left waiting behind the map (the map's Home button): the button goes back to it.
    if (this.waitingBoard()) return { kind: 'resume', at: where(this.current!.id), word: word(this.current!.id) };
    const saved = this.launchSave;
    if (saved && !solved(saved.levelId)) return { kind: 'resume', at: where(saved.levelId), word: word(saved.levelId) };
    if (this.session.progress.history.length === 0 && this.session.progress.solved.size === 0) return { kind: 'first' };
    if (!nextMain) return { kind: 'finished' };
    const unlock = this.pendingUnlock();
    if (unlock !== null) return { kind: 'unlock', chapter: unlock + 1 };
    const at = where(nextMain);
    if (!at) return { kind: 'finished' };
    return { kind: 'next', ...at, word: word(nextMain), glowing: this.catalog.mainPath.filter(solved).length };
  }

  /** A chapter finished whose unlock flight the map hasn't played yet (its index), or null. */
  private pendingUnlock(): number | null {
    return unlockToShow(this.catalog.chapters.map((c) => ({ id: c.id, finished: c.levels.every((id) => this.session.isSolved(id)) })), this.mapSeen).from;
  }

  private showHome(): void {
    for (const el of this.homeBackground()) el.inert = true;
    this.homeScreen.show({ words: homeWords(this.homeStart()), coins: this.wallet.coins, motion: !this.reducedMotion() });
  }

  private closeHome(): void {
    this.homeScreen.root.inert = false;
    this.homeScreen.hide();
    for (const el of this.homeBackground()) el.inert = false;
    this.guardBack();
  }

  /**
   * Play a grown garden again, chosen from the journal (over the map or the home screen). The
   * player's place is kept: a board saved at launch is parked as a retry first, and a board left
   * on the map was parked when the map opened (an untouched one is simply put down).
   */
  private replay(id: string): void {
    if (!this.session.isSolved(id) || !this.journal.isOpen || this.adShowing || this.settingsSheet.isOpen || this.chapterCard.isOpen) return;
    this.journal.close();
    if (this.homeScreen.isOpen) {
      const saved = this.launchSave;
      this.launchSave = null;
      if (saved && saved.levelId !== id && !this.session.isSolved(saved.levelId) && this.catalog.mainIds.has(saved.levelId)) {
        this.parked = [...this.parked.filter((p) => p.levelId !== saved.levelId), saved].slice(-MAX_PARKED);
      }
    }
    if (this.mapScreen.isOpen) {
      this.chapterRun++;
      this.mapScreen.hide();
      for (const el of this.mapBackground()) el.inert = false;
    }
    // A board still waiting behind the map or home has no moves this play, but may hold fireflies
    // (a retry comes back with its board): keep it parked so the policy serves it again as it was.
    if (this.waitingBoard()) this.putDownWaiting();
    this.attempt = this.session.attempt(id);
    this.show({ id, reason: 'replay' }, new Play(this.catalog.board(id), this.catalog.solution(id), this.clock, {}, this.rules(id)));
    this.emit({ type: 'level_start', level: id, reason: 'replay', attempt: this.attempt });
    this.screen.focusMap();
    this.scheduleSave();
  }

  /** Close out the board waiting behind the map or home: logged as left, parked if it holds anything. */
  private putDownWaiting(): void {
    const play = this.play!, cur = this.current!;
    play.pause();
    this.platform.gameplayStop();
    this.emit({
      type: 'level_end', level: cur.id, reason: cur.reason, attempt: this.attempt, outcome: 'quit', seconds: play.seconds,
      placements: play.placements, undos: play.undos, restarts: play.restarts, hints: play.hints,
    });
    const board = boardOf(play);
    const holds = board.placed.length + board.locked.length + board.crossed.length + board.marks.length > 0;
    if (cur.reason !== 'replay' && holds && this.catalog.mainIds.has(cur.id)) {
      this.parked = [...this.parked.filter((p) => p.levelId !== cur.id), {
        levelId: cur.id, key: this.catalog.levelKey(cur.id), reason: cur.reason, ...board,
      }].slice(-MAX_PARKED);
    }
    this.play = null;
    this.current = null;
  }

  /** An unsolved board on the play screen, paused behind the map or the home screen. */
  private waitingBoard(): boolean {
    return this.play !== null && !this.play.solved && this.current !== null;
  }

  /**
   * The map's Home button (and back on the map): the map closes and the home screen opens over
   * whatever waits on the play screen. Never while the chapter card, the journal, a sheet or an
   * ad is up, or while the map is inert through a chapter's moves.
   */
  private goHome(): void {
    if (!this.mapScreen.isOpen || this.mapScreen.root.inert || this.chapterCard.isOpen || this.journal.isOpen
      || this.settingsSheet.isOpen || this.hintSheet.isOpen || this.adShowing) return;
    this.chapterRun++;
    this.mapScreen.hide();
    for (const el of this.mapBackground()) el.inert = false;
    this.releaseGuard();
    this.showHome();
  }

  // ---------------------------------------------------------------- back gesture

  /**
   * One history entry guards the game while the player is past the home screen, so the browser's
   * or Android's back gesture steps back inside the game (a sheet or the journal closes, a garden
   * goes to the map, the map goes home) instead of leaving it. On the home screen there is no
   * guard: back leaves, as a player expects.
   */
  private backGuarded = false;
  /** The next popstate is the game's own `history.back()` (giving up the guard): ignore it. */
  private ignorePop = false;

  /**
   * Give up the guard entry (home is where back leaves the game); its popstate is ours, ignored.
   * Only while the guard is the current entry: in a portal's frame the page may have pushed its
   * own since, and stepping back then would take the player off the portal page instead.
   */
  private releaseGuard(): void {
    if (!this.backGuarded) return;
    this.backGuarded = false;
    if (history.state?.firefly === 'guard') {
      this.ignorePop = true;
      history.back();
    }
  }

  private guardBack(): void {
    // A give-up still on its way (its popstate not yet in): arming now would be undone by it.
    if (this.backGuarded || this.ignorePop) return;
    try {
      history.pushState({ firefly: 'guard' }, '');
      this.backGuarded = true;
    } catch {
      // A sandboxed frame may refuse history: back then behaves as the page's own, as before.
    }
  }

  private onPop(): void {
    this.backGuarded = false;
    if (this.ignorePop) {
      this.ignorePop = false;
      // The player moved on before the give-up landed (left home, or opened the journal or a sheet
      // over it again): arm the guard now.
      if (!this.homeScreen.isOpen || this.journal.isOpen || this.settingsSheet.isOpen) this.guardBack();
      return;
    }
    if (this.back()) this.guardBack();
  }

  /** One step back inside the game. False on the home screen: there, back leaves the game. */
  private back(): boolean {
    if (this.adShowing) return true;
    // A sheet or the journal closes first; over the home screen, home then holds no guard.
    const overHome = this.homeScreen.isOpen;
    if (this.settingsSheet.isOpen || this.hintSheet.isOpen || this.journal.isOpen) {
      if (this.settingsSheet.isOpen) this.settingsSheet.close();
      else if (this.hintSheet.isOpen) this.hintSheet.close();
      else this.journal.close();
      return !overHome;
    }
    if (overHome) return false;
    if (this.mapScreen.isOpen) {
      // The chapter card and its moves own the map until Start: back waits.
      if (this.chapterCard.isOpen || this.mapScreen.root.inert) return true;
      this.goHome();
      // goHome gave up the guard itself; home holds none.
      return false;
    }
    this.openMap();
    return true;
  }

  /**
   * The home screen's button: back into the unfinished board; the map when a chapter's unlock
   * flight is waiting or every garden glows; otherwise the next garden.
   */
  private leaveHome(): void {
    if (!this.homeScreen.isOpen || this.journal.isOpen || this.settingsSheet.isOpen || this.adShowing) return;
    const start = this.homeStart();
    if (this.waitingBoard()) {
      this.closeHome();
      this.resumeClock();
      this.screen.focusMap();
      return;
    }
    const saved = this.launchSave;
    this.launchSave = null;
    this.closeHome();
    if (saved && !this.session.isSolved(saved.levelId) && this.resume(saved)) {
      this.screen.focusMap();
      return;
    }
    if (start.kind === 'unlock' || start.kind === 'finished') {
      this.showMap();
      return;
    }
    this.advance();
    this.screen.focusMap();
  }

  /** Everything under the home screen: inert while it is open (focus and screen readers). */
  private homeBackground(): HTMLElement[] {
    return [...this.screen.root.children].filter((c): c is HTMLElement =>
      c instanceof HTMLElement && c !== this.homeScreen.root && c !== this.journal.root && c !== this.hintSheet.backdrop && c !== this.settingsSheet.backdrop);
  }

  private show(next: NextLevel, play: Play): void {
    if (this.homeScreen.isOpen) this.closeHome();
    cancelFlights();
    const opens = this.catalog.place(next.id);
    this.opening = next.id === this.catalog.mainPath[0] ? FIRST_GARDEN
      : opens && opens.index === 0 && opens.chapter.intro ? introStatus(opens.chapter.intro) : null;
    this.solvedAt = null;
    this.chapterMoment = null;
    this.chapterRun++;
    this.boardMove?.cancel();
    this.boardMove = null;
    if (this.progressTimer !== null) clearTimeout(this.progressTimer);
    this.progressTimer = null;
    this.cancelCues();
    this.screen.hideComplete();
    this.current = next;
    this.play = play;
    this.notice = null;
    this.focusCell = null;
    this.focusRing = false;
    this.board.setFocus(null);
    const board = play.board;
    const { clientWidth: w, clientHeight: h } = this.screen.boardHost;
    this.transform = orientFor(board.w, board.h, w, h);
    this.board.setLevel(board, this.transform);
    this.board.resize(w, h);

    const place = this.catalog.place(next.id);
    const chapter = place?.chapter ?? this.chapterForProgress();
    const dots = chapter.levels.map((id, i): 'done' | 'now' | 'todo' =>
      place && i === place.index ? 'now' : this.session.isSolved(id) ? 'done' : 'todo');
    // The heading is the garden's running number ("Garden 23": how far the player has come); the
    // row beside the difficulty gives its place in the chapter.
    const number = this.gardenNumber(next.id);
    const heading = gardenHeading(place && number !== null
      ? { number, chapter: this.catalog.chapters.indexOf(place.chapter) + 1, index: place.index, total: chapter.levels.length } : null);
    const level = this.catalog.levels.get(next.id);
    this.screen.setChapter(heading.label, heading.title, dots, level ? difficultyOf(level.tier) : undefined, heading.spoken, heading.chapter);
    this.refresh(true);
    this.resumeClock();
    this.platform.gameplayStart();
  }

  /** A main-path garden's running number (1 to the path's length), or null for a bonus garden. */
  private gardenNumber(id: string): number | null {
    const i = this.catalog.mainPath.indexOf(id);
    return i < 0 ? null : i + 1;
  }

  /** For a detour level: the chapter of the next main-path level, for the progress dots. */
  private chapterForProgress() {
    const nextMain = this.catalog.mainPath.find((id) => !this.session.isSolved(id));
    return (nextMain && this.catalog.place(nextMain)?.chapter) || this.catalog.chapters[this.catalog.chapters.length - 1]!;
  }

  // ---------------------------------------------------------------- moves

  /**
   * A tap places or lifts a firefly; a hold (`hold`, also right-click and the X key) marks
   * or clears the player's own X. Either on a hint's X shows its reason again.
   */
  private tap(cell: number, viaKeyboard = false, hold = false): void {
    const play = this.play;
    if (!play || play.solved || this.blocked()) return;
    if (!viaKeyboard) {
      // A pointer tap moves the keyboard's place too, but hides the ring until a key is used.
      this.focusCell = cell;
      this.focusRing = false;
      this.board.setFocus(null);
    }
    this.cancelCues();
    const before = play.evaluation;
    const hadFirefly = play.placed.has(cell);
    const r = hold ? play.mark(cell) : play.tap(cell);
    if (r === 'blocked') return;
    if (r === 'jar-empty') {
      this.notice = { kind: 'jar-empty' };
      this.screen.shakeJar();
      this.playCues(cuesFor(before, play.evaluation, { kind: 'jar-empty' }));
      this.refresh();
      if (viaKeyboard) this.screen.announce('The jar is empty. Call a firefly back first.');
      return;
    }
    if (r === 'hint-x') {
      // A hint's X: its reason again, with the ring round the bush or tiles behind it.
      const shown = play.shown;
      this.notice = shown ? { kind: 'hint', hint: shown } : null;
      this.refresh();
      if (viaKeyboard) this.announceFocus(false);
      if (shown && viaKeyboard) this.screen.announce(shown.reason);
      return;
    }
    this.notice = r === 'locked' ? { kind: 'locked' } : null;
    // First crossing beams in an opening garden: say once that light may cross (feedback 2026-11-12).
    if (r === 'placed' && this.current && crossTipDue({
      opening: this.isOpening(this.current.id), seen: this.tips.has('cross'), board: play.board,
      before: before.fireflies, after: play.evaluation.fireflies, evaluation: play.evaluation,
    })) {
      this.tips.add('cross');
      this.notice = { kind: 'tip-cross' };
    }
    // The player's own X is taught once: after a hint first crosses tiles, or, in an opening
    // garden, by the fourth firefly placed (the playtest: most players never met the hold).
    if ((r === 'placed' || r === 'removed') && !this.notice && !this.tips.has('hold-x')
      && (play.crossGroups.some((g) => g.technique !== 'wrong') || (this.isOpening(this.current!.id) && play.placements >= 4))) {
      this.tips.add('hold-x');
      this.notice = { kind: 'tip-hold' };
    }
    if (r === 'marked' || (hold && r === 'cleared')) this.buzz('light');
    // A placed firefly flies out of the jar and lands when it arrives; a lifted one flies home
    // (a hold on a firefly lifts it too, leaving the X).
    const lifted = r === 'removed' || (r === 'marked' && hadFirefly);
    const flew = r === 'placed' ? this.flight(cell, 'out', false) : lifted ? this.flight(cell, 'home', false) : false;
    // The tick first: a clash's knock (playCues) or a solve's flourish replaces it (a new pattern
    // cancels the running one).
    if (r === 'placed') this.buzz('light');
    if (r === 'placed' || lifted) {
      this.playCues(cuesFor(before, play.evaluation, r === 'placed' ? this.placeMove('placed', cell) : { kind: 'removed' }), flew ? FLIGHT_MS - 80 : 0);
    }
    this.refresh(false, null, flew && r === 'placed' ? cell : null);
    if (viaKeyboard) this.announceFocus(true);
    if (play.solved) this.solved();
    else if (r !== 'locked') this.scheduleSave();
  }

  /** Dragging on after a hold: the same X (set or cleared) on each tile passed over. */
  private paint(cell: number, on: boolean): void {
    const play = this.play;
    if (!play || play.solved || this.blocked()) return;
    if (!play.paint(cell, on)) return;
    this.notice = null;
    this.refresh();
    this.scheduleSave();
  }

  private undo(): void {
    this.move('undo', () => {
      if (this.play?.undo() === 'jar-full') {
        this.notice = { kind: 'jar-empty' };
        this.screen.shakeJar();
        this.playCues([{ kind: 'empty' }]);
      }
    });
  }

  private move(kind: 'undo' | 'reset', fn: () => void): void {
    const play = this.play;
    if (!play || play.solved || this.blocked()) return;
    this.notice = null;
    play.dismissHint();
    this.cancelCues();
    const before = play.evaluation;
    fn();
    if (play.evaluation !== before) this.playCues(cuesFor(before, play.evaluation, { kind }));
    this.refresh();
    // An undo can land on a solved board (a hint rewrote the history): credit it like any solve.
    if (play.solved) this.solved();
    else this.scheduleSave();
  }

  private async hint(): Promise<void> {
    const play = this.play;
    if (!play || play.solved || this.blocked()) return;
    const peek = play.peekHint();
    if (peek.kind === 'none') return;
    // The same pointing hint on the same board: show it again, free (nothing new to learn).
    if (play.repeatsPoint(peek)) {
      play.reshow(peek);
      // Said another way, so the button never seems to do nothing.
      this.notice = { kind: 'hint', hint: peek, again: true };
      this.refresh();
      this.buzz('soft');
      this.screen.announce(noticeStatus(this.notice).sub);
      return;
    }
    // One tap: the garden's free hints first, then any saved from an earlier video. Only once
    // both are used does a sheet appear, offering a video for more.
    // A saved hint is only spent once the hint is given (below), so none is ever lost.
    let source: 'free' | 'bank' | 'ad' | null = this.freeHintsLeft(play) > 0 ? 'free' : this.wallet.bank > 0 ? 'bank' : null;
    if (!source) {
      if (!this.platform.rewardedAds) {
        this.notice = { kind: 'no-hints' };
        this.refresh();
        this.screen.announce('This garden\u2019s hints are used.');
        return;
      }
      play.pause();
      const choice = await this.hintSheet.ask({ free: this.wallet.economy.freeHints, perAd: this.wallet.economy.hintsPerAd });
      // The sheet resolves after it closes; the board may have changed meanwhile only if the play did.
      if (this.play !== play || play.solved) return;
      if (choice === 'ad') {
        const completed = await this.watchRewarded();
        // Credited only when the ad finished (rules.md); a failed or skipped ad credits nothing.
        if (completed && this.play === play && !play.solved) {
          this.wallet.creditAd();
          source = 'ad';
        }
      }
      this.resumeClock();
      if (!source) {
        this.refresh();
        return;
      }
    }
    const before = play.evaluation;
    const h = play.applyHint();
    if (h.kind === 'none') return;
    if (source === 'bank') this.wallet.takeBanked();
    this.emit({ type: 'hint', level: this.current!.id, source, step: hintStep(this.catalog.grade(this.current!.id), hintCell(h)) });
    this.notice = { kind: 'hint', hint: h };
    // A removal sends the wrong firefly home and leaves a hint X on its tile; crossed tiles get
    // their X with a boop (the board); a pointing hint only rings its bush or tile. Nothing is
    // ever placed.
    const flew = h.kind === 'remove' && this.flight(h.cell, 'home', false);
    this.playCues(cuesFor(before, play.evaluation, h.kind === 'remove' ? { kind: 'hint-removed' } : { kind: 'hint-shown' }));
    this.refresh(false, h.kind === 'remove' && !flew ? h.cell : null);
    this.screen.announce(h.reason);
    if (play.solved) this.solved();
    else this.scheduleSave();
  }

  /** This garden's free hints still unused (counting hints its board took in earlier plays). */
  private freeHintsLeft(play: Play): number {
    return Math.max(0, this.wallet.economy.freeHints - play.boardHints);
  }

  private solved(): void {
    const play = this.play!;
    const cur = this.current!;
    play.pause();
    this.platform.gameplayStop();
    this.buzz('success');
    const before = this.wallet.coins;
    // A replay (a grown garden chosen from the journal) earns nothing, finishes no chapter and stays
    // out of the play history, so breathers, journal totals and the hint economy never see it.
    const replay = cur.reason === 'replay';
    // Asked before this solve is recorded: did it finish the chapter?
    const chapter = replay ? null : chapterFinishedBy(this.catalog.chapters, cur.id, (id) => this.session.isSolved(id));
    if (!replay) this.wallet.creditSolve();
    const garden = this.wallet.coins - before;
    // The chapter bonus is credited (and saved) now, so a reload can't lose it; the chapter card shows it.
    if (chapter !== null) this.wallet.creditChapter();
    this.chapterMoment = chapter;
    if (!replay) this.session.record({ levelId: cur.id, reason: cur.reason, solved: true, seconds: play.seconds, hints: play.hints, endedAt: Date.now() });
    this.emit({
      type: 'level_end', level: cur.id, reason: cur.reason, attempt: this.attempt, outcome: 'solved', seconds: play.seconds,
      placements: play.placements, undos: play.undos, restarts: play.restarts, hints: play.hints,
    });
    this.refresh();
    this.flushSave();
    const sub = this.solvedLine(cur.id, play.seconds, play.hints);
    const coins = garden;
    // The policy is pure: peek whether another garden follows (none after the last one). A chapter's
    // end always offers its card, the build's last chapter included.
    const more = chapter !== null || this.session.next(Date.now()) !== null;
    // With motion, the card rises in with the bloom and takes taps once the fireflies lift off.
    const starts = this.board.celebrationStartsIn();
    const cardDelay = starts === null ? 0 : Math.round(starts + CELEBRATION.cardDelay);
    const cardReady = starts === null ? 0 : Math.round(starts + CELEBRATION.cardReady);
    this.solvedAt = Date.now();
    // The +10 flies from the card's chip once it has risen in (its CSS: 400 ms after the card, over
    // 700 ms), then lands in the coin pill, which counts up.
    this.screen.landCoins(before, before + garden, starts === null || garden === 0 ? 0 : cardDelay + 1150 + 560);
    // Without a celebration no firefly flies to the progress track: the dash turns gold now. With
    // one, it turns gold as the first lands; and once the last is due it is gold whatever happened
    // (reduced motion switched on, a resize cancelling the flights, the map opened).
    if (starts === null) this.screen.lightProgress(false);
    else {
      const due = starts + CELEBRATION.releaseStart + CELEBRATION.releaseSpan + RELEASE_MS + 300;
      this.progressTimer = setTimeout(() => {
        this.progressTimer = null;
        this.screen.lightProgress(false);
      }, due);
    }
    const title = completeTitle(this.gardenNumber(cur.id));
    this.screen.showComplete({ title, sub, coins, more, ...(chapter !== null ? { nextLabel: 'Finish the chapter' } : {}) }, cardDelay, cardReady);
    this.screen.announce(`Solved! ${title} ${sub}${coins > 0 ? ` ${coins} coins earned.` : ''}`);
    this.screen.focusNext();
  }

  /** The complete card's line: which garden, how long, and any hints. */
  private solvedLine(levelId: string, seconds: number, hints: number): string {
    const place = this.catalog.place(levelId);
    return completeLine(place
      ? { kind: 'main', chapter: this.catalog.chapters.indexOf(place.chapter) + 1, index: place.index, total: place.chapter.levels.length, area: place.chapter.area }
      : { kind: 'bonus', area: this.chapterForProgress().area }, seconds, hints);
  }

  private finished(): void {
    this.play = null;
    this.current = null;
    this.screen.hideComplete();
    this.screen.setStatus(finishedStatus());
    this.screen.setMoves(false, false, true);
    this.screen.setJar(0, 0);
    this.scheduleSave();
  }

  /** The opening gardens (chapter 1 of the main path), where one-time tips may show. */
  private isOpening(levelId: string): boolean {
    return this.catalog.place(levelId)?.chapter.id === this.catalog.chapters[0]?.id;
  }

  /** A placement as a sound move: its row as drawn on screen, so higher tiles ring higher. */
  private placeMove(kind: 'placed', cell: number): Move {
    const b = this.play!.board;
    return { kind, row: displayCell(this.transform, b.w, b.h, cell)[0], rows: displayDims(this.transform, b.w, b.h)[1] };
  }

  /** Play cues now, or after `delayMs` (a firefly still flying in rings when it lands). */
  private playCues(cues: readonly Cue[], delayMs = 0): void {
    if (cues.length === 0) return;
    // A clash buzzes at once (it is a warning, not a landing); a hint gets a soft one.
    if (cues.some((c) => c.kind === 'conflict')) this.buzz('warn');
    else if (cues.some((c) => c.kind === 'hint')) this.buzz('soft');
    const go = () => {
      for (const c of cues) this.audio.play(VOICE[c.kind], c.kind === 'place' || c.kind === 'hint' ? c.pitch : 0.5);
    };
    // The solve flourish never waits: the complete card is already up.
    this.cancelCues();
    if (delayMs <= 0 || cues.some((c) => c.kind === 'solve')) go();
    else this.cueTimer = setTimeout(() => {
      this.cueTimer = null;
      go();
    }, delayMs);
  }

  /** Drop a landing sound still waiting (its firefly was lifted, the level changed). */
  private cancelCues(): void {
    if (this.cueTimer !== null) clearTimeout(this.cueTimer);
    this.cueTimer = null;
  }

  // ---------------------------------------------------------------- keyboard

  /** Arrows move a focus ring over the board, space/enter places or lifts a firefly, X marks an X, Z undoes, H hints (plan E). */
  private setupKeyboard(): void {
    const host = this.screen.boardHost;
    host.tabIndex = 0;
    host.setAttribute('aria-roledescription', 'puzzle board');
    host.setAttribute('aria-label', 'Garden board. Arrow keys move, space places or lifts a firefly, X marks a tile, Z undoes, H asks for a hint.');
    host.addEventListener('focus', () => {
      // A mouse or touch focus shows no ring; keyboard focus (Tab) does.
      if (host.matches(':focus-visible')) this.showFocus();
    });
    host.addEventListener('blur', () => {
      this.focusRing = false;
      this.board.setFocus(null);
    });
    document.addEventListener('keydown', (e) => this.key(e));
  }

  private key(e: KeyboardEvent): void {
    if (e.defaultPrevented) return;
    // Escape on the map is Continue (a sheet, the journal or the chapter card takes its own Escape).
    if (e.key === 'Escape' && this.mapScreen.isOpen && this.mapScreen.canContinue && !this.mapScreen.root.inert && !this.chapterCard.isOpen && !this.journal.isOpen
      && !this.homeScreen.isOpen && !this.settingsSheet.isOpen && !this.hintSheet.isOpen && !this.adShowing) {
      e.preventDefault();
      this.leaveMap();
      return;
    }
    const a = keyAction(e);
    const play = this.play;
    if (!a || !play || play.solved || this.blocked()) return;
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    if (a.kind === 'undo') {
      e.preventDefault();
      this.undo();
      return;
    }
    if (a.kind === 'hint') {
      e.preventDefault();
      if (!e.repeat) void this.hint();
      return;
    }
    // Arrows and space/enter belong to the board only while it has focus; elsewhere they work buttons.
    if (document.activeElement !== this.screen.boardHost) return;
    e.preventDefault();
    if (this.focusCell === null || !this.focusRing) {
      this.showFocus();
      if (a.kind === 'move') return;
    }
    const b = play.board;
    if (a.kind === 'move') {
      this.focusCell = stepFocus(this.transform, b.w, b.h, this.focusCell!, a.dir, (c) => b.kind[c] === 'void');
      this.board.setFocus(this.focusCell);
      this.announceFocus(false);
    } else if (!e.repeat && b.kind[this.focusCell!] === 'path') {
      this.tap(this.focusCell!, true, a.kind === 'mark');
    }
  }

  private showFocus(): void {
    const play = this.play;
    if (!play) return;
    this.focusCell ??= this.firstFocus();
    this.focusRing = true;
    this.board.setFocus(this.focusCell);
    this.announceFocus(false);
  }

  /** The top-left garden cell as drawn on screen. */
  private firstFocus(): number {
    const b = this.play!.board;
    const [cols, rows] = displayDims(this.transform, b.w, b.h);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = canonicalCell(this.transform, b.w, b.h, r, c);
        if (b.kind[i] !== 'void') return i;
      }
    }
    return 0;
  }

  /** Tell screen readers what the focused cell holds (and who sees whom, after a toggle). */
  private announceFocus(afterToggle: boolean): void {
    const play = this.play;
    if (!play || this.focusCell === null) return;
    const b = play.board, ev: Evaluation = play.evaluation;
    const name = (c: number) => {
      const [r, col] = displayCell(this.transform, b.w, b.h, c);
      return `row ${r + 1}, column ${col + 1}`;
    };
    const [r, c] = displayCell(this.transform, b.w, b.h, this.focusCell);
    let text = describeCell(b, ev, play.locked, this.focusCell, r, c, play.crossed.has(this.focusCell) ? 'hint' : play.marks.has(this.focusCell) ? 'own' : null);
    if (afterToggle && !ev.solved) text += `. ${play.remaining} in the jar.`;
    const clash = afterToggle && ev.conflicts.includes(this.focusCell) ? conflictWords(b, ev.fireflies, name) : null;
    if (clash) text += ` ${clash}`;
    // A solve announces itself (the complete card); don't talk over it.
    if (!ev.solved) this.screen.announce(text);
  }

  /** Dev builds only: frames per second in a corner ("still" while the board draws nothing). */
  private fpsMeter(): void {
    const meter = document.createElement('div');
    meter.className = 'ff-fps';
    meter.setAttribute('aria-hidden', 'true');
    this.screen.root.append(meter);
    let last = this.board.frameStats(), at = performance.now();
    setInterval(() => {
      const now = this.board.frameStats(), t = performance.now();
      const fps = ((now.count - last.count) * 1000) / Math.max(1, t - at);
      meter.textContent = fps < 0.5 ? 'still' : `${Math.round(fps)} fps`;
      last = now;
      at = t;
    }, 500);
  }

  // ---------------------------------------------------------------- e2e

  /** Read and drive the game from Playwright. Null outside the e2e build, where this body is dropped. */
  e2eHooks(): E2EHooks | null {
    if (import.meta.env.MODE !== 'e2e') return null;
    return {
      level: () => {
        const p = this.play, cur = this.current;
        if (!p || !cur) return null;
        return {
          id: cur.id, transform: this.transform, w: p.board.w, h: p.board.h, placed: [...p.placed], locked: [...p.locked],
          crossed: [...p.crossed], marks: [...p.marks], paths: p.board.paths.filter((c) => !p.board.lantern[c]), hints: p.hints,
          answer: [...p.solution].filter((c) => !p.board.lantern[c]), canUndo: p.canUndo, seconds: p.seconds, solved: p.solved, remaining: p.remaining,
          notice: this.notice?.kind ?? null, focus: this.focusRing ? this.focusCell : null,
        };
      },
      cellPoint: (cell) => this.board.cellScreenCenter(cell),
      peekHint: () => this.play?.peekHint().kind ?? null,
      wallet: () => ({ coins: this.wallet.coins, bank: this.wallet.bank }),
      tips: () => [...this.tips],
      audio: () => this.audio.state,
      setStatus: (st) => this.screen.setStatus(st),
      refresh: () => this.refresh(),
      openLevel: (id) => this.show({ id, reason: 'main' }, new Play(this.catalog.board(id), this.catalog.solution(id), this.clock, {}, this.rules(id))),
      frames: () => this.board.frameStats(),
      events: () => this.log.events.map((e) => ({ ...e })),
      chapters: () => this.catalog.chapters.map((c) => [...c.levels]),
      voices: async () => {
        const out: Record<string, { peak: number; rms: number }> = {};
        const all: Voice[] = ['place', 'lift', 'bush', 'hint', 'conflict', 'empty', 'solve', 'land', 'chapter', 'opens'];
        for (const v of all) {
          const off = new OfflineAudioContext(2, 44_100 * 3, 44_100);
          // The engine plays only into a running context; an offline one runs once rendering starts.
          Object.defineProperty(off, 'state', { get: () => 'running' });
          const engine = new AudioEngine(() => off as unknown as AudioContext);
          engine.unlock();
          engine.play(v);
          const d = (await off.startRendering()).getChannelData(0);
          let peak = 0, sum = 0;
          for (const x of d) {
            peak = Math.max(peak, Math.abs(x));
            sum += x * x;
          }
          out[v] = { peak, rms: Math.sqrt(sum / d.length) };
        }
        return out;
      },
      markSolved: (ids) => {
        for (const id of ids) this.session.record({ levelId: id, reason: 'main', solved: true, seconds: 20, hints: 0, endedAt: Date.now() });
        this.flushSave();
      },
      isSolved: (id) => this.session.isSolved(id),
      homeFrames: () => this.homeScreen.frames,
      platform: this.platform as TestPlatform,
    };
  }

  /**
   * At the solve, a firefly flies from its tile up to the garden progress track, and the solved
   * garden's dash turns gold as the first one lands. False when there's no track to fly to (a
   * bonus garden) or motion is reduced: the board handles it.
   */
  private releaseToTrack(from: { x: number; y: number }, gold: boolean, phase: number, cellPx: number): boolean {
    // Nothing flies over a sheet, an ad or the map (the board's own flier stays under them).
    if (this.reducedMotion() || this.blocked()) return false;
    const to = this.screen.progressTarget();
    if (!to) return false;
    release(this.screen.root, from, to, gold, phase, cellPx, () => {
      this.screen.lightProgress(true);
      this.audio.play('land');
    });
    return true;
  }

  /**
   * Show one rewarded ad: sound muted and the game blocked while it plays, logged as an `ad` event.
   * True only if it played to the end; an adapter that rejects (real SDKs do) counts as not finished.
   */
  private async watchRewarded(): Promise<boolean> {
    const started = Date.now();
    this.adShowing = true;
    this.audio.setMuted('ad', true);
    let completed = false;
    try {
      completed = await this.platform.showRewarded();
    } catch (err) {
      console.warn('Rewarded ad failed:', err);
      completed = false;
    } finally {
      this.adShowing = false;
      this.audio.setMuted('ad', false);
    }
    this.emit({ type: 'ad', kind: 'rewarded', completed, seconds: Math.round((Date.now() - started) / 1000) });
    return completed;
  }

  /**
   * The chapter card's "double it" (rewards plan): an optional rewarded ad that pays the chapter
   * bonus once more. Only a finished ad pays; a cancelled one leaves the offer up. Once per card.
   */
  private async doubleChapterBonus(): Promise<void> {
    if (!this.chapterCard.isOpen || !this.platform.rewardedAds || this.adShowing) return;
    const run = this.chapterRun;
    this.chapterCard.doubling(true);
    const completed = await this.watchRewarded();
    if (run !== this.chapterRun || !this.chapterCard.isOpen) {
      // The sequence moved on meanwhile: a garden that opened under the ad gets its clock back.
      this.resumeClock();
      return;
    }
    if (!completed) {
      this.chapterCard.doubling(false);
      return;
    }
    this.wallet.creditDoubler();
    const bonus = this.wallet.economy.chapterBonus ?? 0;
    this.chapterCard.doubled(bonus * 2, this.wallet.coins);
    this.mapScreen.setCoins(this.wallet.coins);
    this.screen.announce(`Chapter bonus doubled: ${bonus * 2} coins.`);
    this.flushSave();
  }

  /** Animate a firefly between the jar and a tile. False when skipped (reduced motion, no layout). */
  private flight(cell: number, direction: 'out' | 'home', gold: boolean): boolean {
    if (this.reducedMotion()) return false;
    const tile = this.board.cellScreenCenter(cell);
    if (!tile) return false;
    const mouth = this.screen.jarMouth();
    this.screen.openJar();
    if (direction === 'out') fly(this.screen.root, mouth, tile, gold);
    else fly(this.screen.root, tile, mouth, gold);
    return true;
  }

  private refresh(quiet = false, removed: number | null = null, arriving: number | null = null): void {
    const play = this.play;
    if (!play) return;
    const ev = play.evaluation;
    const shown: ShownHint | null = play.shown;
    this.board.render({
      evaluation: ev,
      locked: play.locked,
      // The ring: a point's bush or tile; for a cross, the lead reason's bush or tiles and the
      // X marks that reason covers, so "this tile" in its line is the one ringed.
      because: new Set(shown?.kind === 'point' ? shown.because : shown?.kind === 'cross' ? [...shown.because, ...shown.parts[0]!.cells] : []),
      crossed: play.crossed,
      marks: play.marks,
      solved: ev.solved,
    }, { quiet, removed, arriving, arrivalMs: FLIGHT_MS - 80 });
    const untouched = play.placements === 0 && play.locked.size === 0 && play.crossed.size === 0 && play.marks.size === 0;
    // An untouched board may open with its own line: the first garden's teaching, or what a
    // chapter brings on its first garden (flow plan C).
    const opening = this.opening && opensUntouched({
      placed: play.placed.size, locked: play.locked.size, placements: play.placements, solved: ev.solved, notice: this.notice !== null,
    }) ? this.opening : null;
    const status = opening ? opening
      : ev.solved || !this.notice
        ? boardStatus(ev, untouched, this.current?.reason === 'replay' ? 0 : PLAYER_CONFIG.economy.coinsPerSolve, play.remaining)
        : noticeStatus(this.notice);
    this.screen.setStatus(status);
    this.screen.setJar(play.remaining, play.jarSize);
    this.screen.setMoves(play.canUndo, play.placed.size + play.marks.size > 0, ev.solved);
    this.screen.setCoins(this.wallet.coins);
    this.screen.setHints(this.freeHintsLeft(play), this.wallet.bank);
  }
}
