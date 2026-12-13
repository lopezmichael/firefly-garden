import type { DailyOffer, HomeWords } from '../state/home.ts';
import { BRIDGES, CHAIN, chainStates } from '../state/island/chain.ts';
import type { ChainState } from '../state/island/chain.ts';
import { resolveIsland } from '../state/island/types.ts';
import type { Island, Planted, ResolvedIsland } from '../state/island/types.ts';
import { paint, readColors } from '../view/island/bake.ts';
import type { Colors } from '../view/island/bake.ts';
import { chainFit, panBy, viewPlacement, zoomAbout } from '../view/island/camera.ts';
import type { Pt } from '../view/island/camera.ts';
import { chainContent, fireflyAnchors, islandContent, placeIsland, toScreen } from '../view/island/fit.ts';
import { project } from '../view/island/geo.ts';
import { drawIsland, drawPieces, ISLAND_FRAME, islandFrame } from '../view/island/island.ts';
import type { Frame } from '../view/island/island.ts';
import { bridgeShapes, chainBodies, chainCentre, chainFrame, chainOrigin, chainTapTarget, flightPath } from '../view/island/chain.ts';
import { LANTERN } from '../view/island/props.ts';
import { IslandScene } from '../view/island/scene.ts';
import type { Emote, Placement, SceneState, StoneState } from '../view/island/scene.ts';
import { FIREFLY_SVG } from './flight.ts';
import { coin, icon } from './icons.ts';

/**
 * The island home (docs/plans/2026-12-11-island-home.md): shown on every launch and whenever the
 * player leaves a board, over everything; it is the garden map too. The island in play lives
 * behind (`view/island/scene.ts`); over it the title card (the island's name, its news, how many
 * gardens glow), settings, the coins, the chapter stones as buttons, the chapter list, Continue and
 * the journal. A newly finished chapter's firefly flies from its stone to the next. Text is set
 * with textContent; the only markup is icons and the constant firefly.
 */

export interface ChapterView {
  /** The chapter's number across the whole game (the Orchard's first is 6), shown on its lantern. */
  readonly number: number;
  readonly title: string;
  readonly solved: number;
  readonly total: number;
  readonly state: StoneState;
  /** A garden left unfinished in this chapter is waiting. */
  readonly waiting: boolean;
}

export interface IslandView {
  /** The island the home centres on: its index in the chain (`state/island/chain.ts`). */
  readonly island: number;
  readonly words: HomeWords;
  readonly coins: number;
  readonly motion: boolean;
  /** The island's name, as the title card shows it ("The Rose Bed"). */
  readonly name: string;
  readonly glowing: number;
  readonly total: number;
  readonly chapters: readonly ChapterView[];
  /** The shown island's planting. */
  readonly planted: Planted;
  /** The player's planting on the chain's other islands, by island id (drawn as planted, not fully). */
  readonly otherPlanting: ReadonlyMap<string, Planted>;
  /** Islands whose friend has moved in (every garden of the area glows), by island id. */
  readonly friends: ReadonlySet<string>;
  /** The island's spots a button sits on: open ones to plant, planted ones with looks to swap. */
  readonly spots: readonly SpotView[];
  /** A newly finished chapter (its stone's index) whose firefly flies to the next stone now, or null. */
  readonly flyFrom: number | null;
  /** The day's garden: none (yet, or done for today), a new one, or one left mid-play. */
  readonly daily: DailyOffer;
}

/** An island spot's button (slice 4): open to plant, or planted with other looks to swap to. */
export interface SpotView {
  readonly id: string;
  readonly name: string;
  readonly state: 'open' | 'planted';
  readonly price: number;
  /** Open, and the coins cover it: it glows while the Plant button shows the spots. */
  readonly afford: boolean;
  /** The one open spot shown, glowing, before the Plant button is pressed (B3). */
  readonly suggested: boolean;
}

export interface IslandHandlers {
  go(): void;
  journal(): void;
  settings(): void;
  daily(): void;
  /** A spot's button. */
  plant(spot: string): void;
}

/** The landing (the *Planting 3* board): the piece drops in with a bounce while pollen bursts. */
const LAND_MS = 900;

/** The moves between the board and the island at a chapter's end (the board shrinking in, the zoom). */
export const MOVE_MS = 900;
/** The stone flight: a wait, the trip, then the landing ring. */
const FLIGHT = { delay: 500, travel: 2600, land: 900 } as const;
/** The same flight when the player asked for it (Start chapter N): no wait, a quicker trip. */
const FLIGHT_ASKED = { delay: 150, travel: 1500, land: 900 } as const;
/** Split screens at least this tall show the chapter list in the panel; others open it as a sheet. */
const LIST_INLINE_H = 600;

/** The world flight: the flock's trip over the bridge, and the camera settling on the island it reached. */
export const WORLD_FLIGHT = { travel: 3400, settle: 900 } as const;
/** The part of the world flight the bridge is built in: the flock lays its planks between these. */
const BUILD = { from: 0.18, to: 0.78 } as const;
/** How far the camera may look past the first and last islands, in screen pixels. */
const PAN_SLACK = 60;
/** An arrow key's step, in screen pixels. */
const PAN_STEP = 48;
/** A press that moves less than this is a tap, not a drag. */
const DRAG_START = 6;
/** How long after the last ctrl-scroll tick the zoom settles (and the scene rebakes at its size). */
const WHEEL_SETTLE_MS = 180;
/** Glides between islands, and to and from the whole chain (ms). */
const FLY_MS = 450;
const MAP_MS = 520;

/** What a chain island is to the player, beside its name: how to reach it, or that it is still to come. */
/** An island's name in the chain: "The Orchard", or "???" for the islet not designed yet. */
function chainName(n: number): string {
  const c = CHAIN[n]!;
  return c.mystery ? '???' : `The ${c.island.area}`;
}

function chainWords(n: number, st: ChainState | undefined, current: number): string {
  if (st === 'mystery') return 'More to come';
  // Behind the current island, every garden glows: the path only moves on once it all does. Ahead
  // and reached, a world flight has just built the bridge to it.
  if (st !== 'planned') return n < current ? 'Every garden glows' : 'The bridge is built';
  const before = CHAIN[n - 1];
  return before && !before.mystery ? `Finish the ${before.island.area} to cross` : 'Not reached yet';
}

/** How long a tapped stone's chapter shows in the title card before the island's name comes back. */
const STONE_NOTE_MS = 3200;
/** How long the welcome gift waits for a first tap before it goes on its own (B5; motion only). */
const GIFT_MS = 8000;
/** How long the coins take to count up through the gift. */
const COUNT_MS = 900;
/** A press on an island's dot held this long names it, and doesn't fly there (B6). */
const PEEK_MS = 450;
/** How long a long-pressed dot's name stays once the finger lifts. */
const PEEK_HOLD_MS = 1500;
/** The island's name under its dot: the height reserved for it under the nav row. */
const NAV_NAME_H = 22;

/**
 * A clock that runs on the page's frames: `tick` gets the time run so far each frame, and last `ms`
 * itself. A frame counts at most 50 ms, so a stall (the island's first bake can hold a phone for
 * seconds) uses none of it. Returns what stops it.
 */
function frameClock(ms: number, tick: (run: number) => void): () => void {
  let last: number | null = null, run = 0, frame = 0;
  const step = (now: number) => {
    run = Math.min(ms, run + Math.min(50, now - (last ?? now)));
    last = now;
    frame = run < ms ? requestAnimationFrame(step) : 0;
    tick(run);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class IslandHome {
  readonly root = el('section', 'ff-home ff-island');
  private readonly stage = el('div', 'ff-home-stage');
  private readonly card = el('div', 'ff-home-card');
  private readonly title = el('h1', 'ff-home-title');
  /** The card's news line, shown only when there is news (B2). */
  private readonly news = el('p', 'ff-home-news');
  private readonly count = el('p', 'ff-home-count');
  private readonly listButton = el('button', 'ff-island-list-btn', 'Chapters');
  /** The chapter list: a sheet in the card's place on phones (its head closes it), a standing list in a tall side panel. */
  private readonly list = el('div', 'ff-island-chapters');
  private readonly listName = el('strong', 'ff-island-chapters-name');
  private readonly listClose = el('button', 'ff-island-chapters-close', 'Close');
  private readonly rows = el('ol', 'ff-island-chapter-rows');
  private readonly settings: HTMLButtonElement;
  private readonly coins = el('span', 'ff-home-coins-n');
  private readonly coinPill = el('div', 'ff-home-coins');
  /** The welcome-back gift, beside the coins until the first tap or `GIFT_MS` (return-coins plan, 1; B5). */
  private readonly gift = el('p', 'ff-home-gift');
  /** The gift goes on its own after `GIFT_MS` of the page's frames (motion only), or on the first tap or key. */
  private giftClock: (() => void) | null = null;
  private readonly dismissGift = () => this.endGift(true);
  /** The island the home last opened on (Pip's wonder at a new one), or null before the first. */
  private shownIsland: number | null = null;
  /** The coin count counting up through the gift, and the balance it lands on. */
  private countClock: (() => void) | null = null;
  private countTo = 0;
  /** The Plant button, the coin chip's sprout: shown while any spot is open, it shows them all (B3). */
  private readonly sprout = el('button', 'ff-home-sprout');
  private readonly spots = el('ol', 'ff-island-spots');
  /** A piece dropping in, and the pollen around it (null when none). */
  private landing: { canvas: HTMLCanvasElement; anim: Animation; done: () => void } | null = null;
  private readonly stones = el('ol', 'ff-island-stones');
  private readonly actions = el('div', 'ff-home-actions');
  /** Today's garden: a smaller outlined button over the big one, so the path stays the main thing. */
  private readonly daily = el('button', 'ff-home-daily');
  private readonly go = el('button', 'ff-home-go');
  private readonly goLabel = el('span', 'ff-home-go-label');
  private readonly goSub = el('span', 'ff-home-go-sub');
  /** The card as a pill: the name of the island nearest the middle when it isn't the current one (B1). */
  private readonly pill = el('p', 'ff-home-pill');
  /** What the pill shows (its name and words), so a pan only rewrites it when the island changes. */
  private pillKey = '';
  /** The player has looked around (panned, zoomed, opened a sheet) since the home opened: no news (B0). */
  private collapsed = false;
  /** Island to island: back down the chain, a dot per island, up it, and the whole chain. */
  private readonly nav = el('nav', 'ff-island-nav');
  private readonly navPrev = el('button', 'ff-island-nav-arrow');
  private readonly navNext = el('button', 'ff-island-nav-arrow');
  private readonly navDots = el('div', 'ff-island-nav-dots');
  /** The name of the island whose dot is current (or long-pressed), always shown under it (B6). */
  private readonly navName = el('span', 'ff-island-nav-name');
  /** Which dot's name shows, so a pan only moves it when that changes (-1: place it afresh). */
  private navNameAt = -1;
  /** A long-pressed dot whose name shows instead of the current one's, and the timer that puts it back. */
  private navPeek: number | null = null;
  private peekTimer: ReturnType<typeof setTimeout> | null = null;
  /** A press being held on a dot (and which), and a dot just named by one (its click flies nowhere). */
  private hold: ReturnType<typeof setTimeout> | null = null;
  private holdDot: number | null = null;
  private peeked: number | null = null;
  private readonly mapButton = el('button', 'ff-island-nav-map');
  private readonly mystery = el('div', 'ff-island-pill', '???');
  private readonly handlers: IslandHandlers;
  private colors: Colors | null = null;
  private scene: IslandScene | null = null;
  private view: IslandView | null = null;
  /** Where the island sits fitted to its space, and where it sits once the player has looked around. */
  private base: Placement | null = null;
  private at: Placement | null = null;
  /** How far the player has dragged the chain, in frame pixels (so a resize keeps what is in view). */
  private pan: Pt = { x: 0, y: 0 };
  /** The zoom over the fitted island: 1, down to the whole chain in view (`chainFit`). */
  private z = 1;
  /** A pinch, ctrl-scroll or zoom glide still moving: the scene scales its bakes until it settles. */
  private zoomLive = false;
  /** The zoom that fits the whole chain in the space (`chainFit`), kept from the last layout. */
  private wholeZ = 1;
  /** The island an island-to-island glide is heading for (prev and next step on from it mid-glide). */
  private flyTarget: number | null = null;
  private wheelTimer: ReturnType<typeof setTimeout> | null = null;
  /** The island's space on screen (the fitted island fills it; the whole chain fits in it). */
  private space: { x: number; y: number; w: number; h: number } | null = null;
  /** Pointers down on the chain, and the pinch two of them make. */
  private readonly touches = new Map<number, Pt>();
  private pinch: { ids: readonly number[]; d: number; z: number; mid: Pt; pan: Pt } | null = null;
  private drag: { id: number; x: number; y: number; px: number; py: number; t: number; vx: number; vy: number; moved: boolean } | null = null;
  private dragged = false;
  private glide = 0;
  /** Where a glide is heading, pan and zoom (null for a fling, or none): motion turned off lands it there. */
  private glideTo: { x: number; y: number; z: number } | null = null;
  private worldDone: (() => void) | null = null;
  private sceneState: SceneState | null = null;
  /** The island the chain centres on (the current area's), and islands a world flight has reached since. */
  private current = 0;
  /** The frame the chain is drawn in: the current island at the main frame's origin (`chainFrame`). */
  private frame: Frame = ISLAND_FRAME;
  private readonly arrived = new Set<number>();
  private readonly builtInto = new Set<number>();
  private world = 0;
  private worldTimer: ReturnType<typeof setTimeout> | null = null;
  private resolved: ResolvedIsland | null = null;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  private flightTimer: ReturnType<typeof setTimeout> | null = null;
  private landTimer: ReturnType<typeof setTimeout> | null = null;
  private flight: Animation | null = null;
  private landed: (() => void) | null = null;
  private zoom: Animation | null = null;

  constructor(handlers: IslandHandlers) {
    this.handlers = handlers;
    this.root.hidden = true;
    this.title.id = 'ff-home-title';

    // The news changes with each launch; it is read once, as the screen opens.
    this.news.setAttribute('role', 'status');
    this.news.hidden = true;
    const countRow = el('div', 'ff-home-count-row');
    this.listButton.type = 'button';
    this.listButton.id = 'ff-island-list-btn';
    this.list.id = 'ff-island-chapters';
    this.rows.setAttribute('aria-labelledby', 'ff-island-list-btn');
    this.listButton.setAttribute('aria-controls', this.list.id);
    this.listButton.setAttribute('aria-expanded', 'false');
    this.listButton.addEventListener('click', () => this.toggleList());
    // The sheet covers the card, so it carries its own way back to it.
    this.listClose.type = 'button';
    this.listClose.setAttribute('aria-label', 'Close the chapter list');
    this.listClose.addEventListener('click', () => this.closeList());
    const head = el('div', 'ff-island-chapters-head');
    head.append(this.listName, this.listClose);
    this.list.append(head, this.rows);
    countRow.append(this.count, this.listButton);
    this.pill.setAttribute('role', 'status');
    this.pill.hidden = true;
    this.card.append(this.title, this.news, countRow, this.pill);
    this.list.hidden = true;

    // The gift hangs off the pill's left edge, so it follows the pill whatever its width.
    this.coinPill.append(coin(), this.coins, this.gift, this.sprout);
    this.sprout.type = 'button';
    this.sprout.hidden = true;
    this.sprout.append(icon('sprout'));
    this.sprout.setAttribute('aria-label', 'Places to plant');
    this.sprout.setAttribute('aria-controls', 'ff-island-spots');
    this.spots.id = 'ff-island-spots';
    this.sprout.addEventListener('click', () => this.showSpots(this.root.dataset.spots !== 'all'));
    // A tap anywhere else puts the spots away; a drag (its click swallowed in watchDrag) leaves them.
    this.root.addEventListener('click', (e) => {
      if (e.target instanceof Node && !this.spots.contains(e.target) && !this.sprout.contains(e.target)) this.showSpots(false);
    });
    this.spots.setAttribute('aria-label', 'Places to plant');
    this.gift.hidden = true;
    this.gift.setAttribute('role', 'status');
    // With motion it fades out as it goes; under reduced motion it simply goes (endGift).
    this.gift.addEventListener('animationend', (e) => { if (e.animationName === 'ff-gift-out') this.gift.hidden = true; });
    this.go.type = 'button';
    this.go.append(this.goLabel, this.goSub);
    // At rest the main button is today's garden (B4).
    this.go.addEventListener('click', () => (this.view?.words.action === 'daily' ? this.handlers.daily() : this.handlers.go()));
    // Opening a sheet collapses the card, as a pan does (B0).
    const journal = this.iconButton('ff-home-icon', 'book', 'Garden journal', () => { this.collapse(); this.handlers.journal(); });
    this.settings = this.iconButton('ff-home-icon ff-island-gear', 'settings', 'Settings', () => { this.collapse(); this.handlers.settings(); });
    this.daily.type = 'button';
    this.daily.append(icon('today'), el('span', 'ff-home-daily-label', "Today's garden"));
    this.daily.addEventListener('click', () => this.handlers.daily());
    // A row of its own above the big button, inside the actions, so the island fits around it too.
    const row = el('div', 'ff-home-row');
    row.append(this.go, journal);
    const dailyRow = el('div', 'ff-home-daily-row');
    dailyRow.append(this.daily);
    this.actions.append(dailyRow, row);
    this.stones.setAttribute('aria-label', 'Chapter stones');
    // The lantern's size and window, from its drawing (props.ts), for the buttons and numbers over it:
    // each button is centred half the lantern's height above its foot (`stonePoint`).
    const lamp = { h: LANTERN.top + 5, foot: LANTERN.top / 2, wx: LANTERN.window.x, wy: LANTERN.window.y + LANTERN.top / 2 };
    for (const [k, v] of Object.entries(lamp)) this.stones.style.setProperty(`--ff-lantern-${k}`, `${v}px`);
    this.mystery.setAttribute('aria-hidden', 'true');
    this.buildNav();
    this.root.append(this.stage, this.mystery, this.spots, this.stones, this.nav, this.settings, this.coinPill, this.card, this.list, this.actions);
    this.watchDrag();
    this.watchWheel();
    this.watchTap();
    // Escape closes the chapter sheet (never the inline panel).
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.root.dataset.list === 'open') {
        e.stopPropagation();
        this.closeList();
        return;
      }
      this.key(e);
    });

    new ResizeObserver(() => { if (this.isOpen) this.layout(); }).observe(this.root);
    document.addEventListener('visibilitychange', () => this.scene?.setVisible(!document.hidden));
    this.watchPixelRatio();
  }

  /** A move to a screen of another pixel density keeps the CSS size, so no resize fires: rebake then too. */
  private watchPixelRatio(): void {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
      if (this.isOpen) this.layout();
      this.watchPixelRatio();
    }, { once: true });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Frames the scene has drawn (for tests: a still scene draws no more). */
  get frames(): number {
    return this.scene?.frames ?? 0;
  }

  /** The emote Pip shows now (or null), and where Pip is on screen (for tests). */
  get pip(): { emote: Emote | null; x: number; y: number } | null {
    if (!this.scene || !this.at || !this.sceneState) return null;
    const { x, y } = this.sceneState.pip;
    return { emote: this.scene.mood, ...toScreen(this.at, x, y) };
  }

  show(view: IslandView): void {
    this.view = view;
    this.clearNote();
    this.endGift(false);
    // Named for the island, not by the title, which a tapped stone borrows for a moment.
    this.root.setAttribute('aria-label', view.name);
    this.showName();
    this.news.textContent = view.words.news ?? '';
    this.news.hidden = view.words.news === null;
    this.listName.textContent = view.name;
    this.setCoins(view.coins);
    this.stones.replaceChildren(...view.chapters.map((c, i) => this.stone(c, i)));
    this.setSpots(view.spots);
    this.rows.replaceChildren(...view.chapters.map((c) => this.chapterRow(c)));
    this.setDaily(view.daily, view.words);
    this.stopFlight();
    this.stopWorld();
    // Zoom first: a zoom glide stopped after it would settle (and rebake) at a zoom about to go.
    this.resetZoom();
    this.stopGlide();
    this.stopLanding();
    this.zoom?.cancel();
    this.zoom = null;
    this.toggleList(false);
    // The camera opens on the current island.
    this.current = CHAIN[view.island] && !CHAIN[view.island]!.mystery ? view.island : 0;
    this.frame = chainFrame(this.current);
    this.arrived.clear();
    this.builtInto.clear();
    this.pan = { x: 0, y: 0 };
    this.root.dataset.near = String(this.current);
    this.showSpots(false);
    this.collapsed = false;
    this.setCardState('full');
    this.root.hidden = false;
    this.root.dataset.motion = view.motion ? 'full' : 'reduced';
    if (!this.scene) {
      this.colors ??= readColors();
      this.scene = new IslandScene(this.stage, this.colors);
      this.scene.setVisible(!document.hidden);
    }
    this.scene.setMotion(view.motion);
    const island = this.island;
    const r = resolveIsland(island, view.planted, view.friends.has(island.id));
    this.resolved = r;
    this.sceneState = {
      frame: this.home,
      shapes: drawIsland(r, { frame: this.home, stones: this.stoneStates }),
      stones: island.stones.map((s, i) => {
        const e = r.tiles.get(`${s.i},${s.j}`)?.e ?? 0;
        const [x, y] = project(this.home, s.i + 0.5, s.j + 0.5, e);
        return { x, y, state: this.stoneStates[i] ?? 'dark' };
      }),
      fireflies: fireflyAnchors(island, this.home, view.glowing),
      pip: (([x, y]) => ({ x, y }))(project(this.home, island.pip.i, island.pip.j, island.pip.z)),
      bodies: chainBodies(this.chainStates(), this.current, this.builtInto, view.otherPlanting, undefined, view.friends),
    };
    this.scene.set(this.sceneState);
    // Pip greets you (B11): glad for a chapter just finished, in wonder on a new island, pointing
    // at today's garden while it waits, else a wave. Decorative: the card says all of it in words.
    const newIsland = this.shownIsland !== null && this.shownIsland !== view.island;
    this.shownIsland = view.island;
    this.scene.emote(view.flyFrom !== null ? 'heart' : newIsland ? 'wonder' : view.daily === 'new' ? 'today' : 'wave');
    this.root.dataset.scene = 'ready';
    delete this.root.dataset.worldFlight;
    this.layout();
    this.focusContinue();
    // A chapter finished since the island last showed it: its firefly flies on to the next stone.
    if (view.flyFrom !== null && view.motion) this.fly(view.flyFrom, FLIGHT);
  }

  /** Each chapter stone's state, as the lanterns' windows show it. */
  private get stoneStates(): StoneState[] {
    return this.view?.chapters.map((c) => c.state) ?? [];
  }

  /** The island the home centres on. */
  private get island(): Island {
    return CHAIN[this.current]!.island;
  }

  /** The frame it is drawn in: sized for it (`islandFrame`). */
  private get home(): Frame {
    return islandFrame(this.island);
  }

  /** The main button, which at rest is today's garden; when that is done too, Settings. */
  focusContinue(): void {
    (!this.go.disabled ? this.go : this.settings).focus({ preventScroll: true });
  }

  /**
   * Today's garden, with the big button's words as the day leaves them: its own button over the big
   * one while there is a path to follow (hidden when there is none to play, and named for a garden
   * left mid-play); at rest, the big button itself, which waits for tomorrow once it is solved (B4).
   */
  setDaily(offer: DailyOffer, words: HomeWords): void {
    if (this.view) this.view = { ...this.view, daily: offer, words };
    this.goLabel.textContent = words.go;
    this.goSub.textContent = words.sub;
    const wasFocused = document.activeElement === this.go;
    this.go.disabled = words.action === null;
    if (wasFocused && this.go.disabled) this.focusContinue();
    const hide = offer === null || words.action === 'daily';
    const changed = this.daily.hidden !== hide;
    this.daily.hidden = hide;
    this.daily.setAttribute('aria-label', offer === 'resume' ? "Back to today's garden" : "Today's garden");
    if (changed && this.isOpen && this.scene) this.layout();
  }

  /**
   * The coin pill, after a change while the island is open (the welcome gift, the chapter card's
   * double), with the spots as the new balance leaves them (which glow, the chip's sprout).
   */
  setCoins(coins: number, spots?: readonly SpotView[]): void {
    this.stopCount();
    this.coins.textContent = String(coins);
    this.coinPill.setAttribute('aria-label', `${coins} coins`);
    if (spots) this.setSpots(spots);
  }

  /** The spot buttons and the coin chip's sprout. Focus on a spot's button stays on it. */
  private setSpots(spots: readonly SpotView[]): void {
    const focused = document.activeElement instanceof HTMLElement && this.spots.contains(document.activeElement)
      ? document.activeElement.closest<HTMLElement>('[data-spot]')?.dataset.spot : undefined;
    this.spots.replaceChildren(...spots.map((v) => {
      const li = el('li', 'ff-island-spot-item');
      li.dataset.spot = v.id;
      li.dataset.state = v.state;
      li.dataset.afford = String(v.afford);
      li.dataset.suggested = String(v.suggested);
      const b = el('button', 'ff-island-spot');
      b.type = 'button';
      b.setAttribute('aria-label', v.state === 'planted' ? `${v.name}: planted. Change its look` : `${v.name}: plant for ${v.price} coins`);
      if (v.state === 'open') b.append(icon('sprout'));
      b.addEventListener('click', () => this.plant(v.id));
      li.append(b);
      return li;
    }));
    const none = !spots.some((v) => v.state === 'open');
    this.sprout.hidden = none;
    if (none) this.showSpots(false);
    this.placeSpots();
    if (focused) {
      // The same spot again, unless it is no longer shown (another became the suggested one).
      const b = this.spots.querySelector<HTMLElement>(`[data-spot="${CSS.escape(focused)}"] button`);
      if (b && b.getClientRects().length > 0) b.focus({ preventScroll: true });
      else this.spotFocusAway();
    }
  }

  /**
   * A piece planted (or a spot's look changed) while the island is open: the coins and spots
   * update, and the piece drops in on its spot with a bounce and a burst of pollen, then the
   * island is baked with it. Without motion it is simply there.
   */
  plantLanded(view: IslandView, spotId: string): void {
    if (!this.isOpen || !this.scene || !this.sceneState) return;
    this.stopLanding();
    this.view = view;
    this.setCoins(view.coins, view.spots);
    this.keepFocus(spotId);
    const r = resolveIsland(this.island, view.planted, view.friends.has(this.island.id));
    this.resolved = r;
    const full = drawIsland(r, { frame: this.home, stones: this.stoneStates });
    const spot = this.island.spots.find((s) => s.id === spotId);
    const look = spot?.looks.find((l) => l.id === view.planted.get(spotId));
    const at = this.at, pieces = look?.props ?? [];
    const settle = () => this.setShapes(full);
    if (!spot || !at || this.root.dataset.motion !== 'full') return settle();
    this.pollen(spot);
    if (pieces.length === 0) return settle();
    // The island without the new pieces (its ground and tiles changed already), the pieces dropping in above.
    const dropping = new Set(pieces);
    this.setShapes(drawIsland({ ...r, props: r.props.filter((p) => !dropping.has(p)) }, { frame: this.home, stones: this.stoneStates }));
    const dpr = Math.min(2, devicePixelRatio || 1);
    const canvas = el('canvas', 'ff-island-piece');
    canvas.setAttribute('aria-hidden', 'true');
    const home = this.home;
    canvas.width = Math.max(1, Math.round(home.w * at.k * dpr));
    canvas.height = Math.max(1, Math.round(home.h * at.k * dpr));
    canvas.style.width = `${(home.w * at.k).toFixed(1)}px`;
    canvas.style.height = `${(home.h * at.k).toFixed(1)}px`;
    canvas.style.left = `${at.x.toFixed(1)}px`;
    canvas.style.top = `${at.y.toFixed(1)}px`;
    const g = canvas.getContext('2d');
    if (!g) return settle();
    g.setTransform(at.k * dpr, 0, 0, at.k * dpr, 0, 0);
    this.colors ??= readColors();
    paint(g, drawPieces(r, pieces, { frame: home }), this.colors);
    // It drops toward its own spot.
    const p = this.spotPoint(spot);
    if (p) canvas.style.transformOrigin = `${(p.x - at.x).toFixed(1)}px ${(p.y - at.y).toFixed(1)}px`;
    this.stage.after(canvas);
    const anim = canvas.animate(
      [{ transform: 'translateY(-16px) scale(0.55)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: LAND_MS, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'forwards' },
    );
    const done = () => {
      if (this.landing?.anim !== anim) return;
      this.landing = null;
      settle();
      canvas.remove();
    };
    this.landing = { canvas, anim, done };
    anim.onfinish = done;
    anim.oncancel = done;
  }

  /**
   * After planting, focus goes back where the sheet was opened from if it is still there (the
   * spot's button, now a swap, or the chip's sprout), else to Continue: never lost to the page.
   */
  private keepFocus(spotId: string): void {
    const a = document.activeElement;
    if (a instanceof HTMLElement && a !== document.body && this.root.contains(a) && a.isConnected && !a.closest('[hidden]')) return;
    const spot = this.spots.querySelector<HTMLElement>(`[data-spot="${CSS.escape(spotId)}"] button`);
    (spot ?? (!this.sprout.hidden ? this.sprout : null))?.focus({ preventScroll: true });
    if (!spot && this.sprout.hidden) this.focusContinue();
  }

  /** Lands a piece in the air at once (shown afresh, hidden, moved, motion turned off). */
  private stopLanding(): void {
    this.root.querySelectorAll('.ff-island-pollen').forEach((n) => n.remove());
    const l = this.landing;
    if (!l) return;
    l.anim.cancel();
    l.done();
  }

  /** Pollen bursting from a spot as its piece lands: a few gold motes, gone when their animation ends. */
  private pollen(spot: Island['spots'][number]): void {
    const p = this.spotPoint(spot);
    if (!p) return;
    for (let n = 0; n < 6; n++) {
      const mote = el('span', 'ff-island-pollen');
      mote.setAttribute('aria-hidden', 'true');
      const a = (n / 6) * Math.PI * 2 + 0.4, d = 18 + (n % 2) * 10;
      mote.style.left = `${(p.x + Math.cos(a) * d).toFixed(1)}px`;
      mote.style.top = `${(p.y + Math.sin(a) * d * 0.6 - 8).toFixed(1)}px`;
      mote.style.animationDelay = `${n * 60}ms`;
      mote.addEventListener('animationend', () => mote.remove());
      this.root.append(mote);
    }
  }

  /** New island shapes into the scene (it bakes them on its next frame). */
  private setShapes(shapes: SceneState['shapes']): void {
    if (!this.scene || !this.sceneState) return;
    this.sceneState = { ...this.sceneState, shapes };
    this.scene.set(this.sceneState);
  }

  /** A spot's middle, at its ground's height, in the screen's own pixels. */
  private spotPoint(spot: Island['spots'][number]): { x: number; y: number } | null {
    if (!this.at) return null;
    const e = this.resolved?.tiles.get(`${spot.at.i},${spot.at.j}`)?.e ?? 0;
    const [fx, fy] = project(this.home, spot.at.i + spot.size / 2, spot.at.j + spot.size / 2, e);
    return toScreen(this.at, fx, fy);
  }

  /** The Plant button's spots (B3): all of them, the affordable ones glowing, or the suggested one alone. */
  private showSpots(all: boolean): void {
    if (this.root.dataset.spots === (all ? 'all' : 'one')) return;
    this.root.dataset.spots = all ? 'all' : 'one';
    this.sprout.setAttribute('aria-expanded', String(all));
    const focus = document.activeElement;
    if (focus instanceof HTMLElement && this.spots.contains(focus) && focus.getClientRects().length === 0) this.spotFocusAway();
  }

  /** Focus on a spot that is put away moves to the Plant button, else to Continue: never lost to the page. */
  private spotFocusAway(): void {
    if (this.sprout.hidden) this.focusContinue();
    else this.sprout.focus({ preventScroll: true });
  }

  private placeSpots(): void {
    if (!this.at) return;
    const k = this.at.k.toFixed(3);
    for (const li of this.spots.children) {
      if (!(li instanceof HTMLElement)) continue;
      const spot = this.island.spots.find((s) => s.id === li.dataset.spot);
      const p = spot && this.spotPoint(spot);
      if (!p) continue;
      li.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      li.style.setProperty('--ff-stone-k', k);
    }
  }

  /**
   * The welcome-back gift: `+N from the fireflies` beside the coin pill, which already counts it
   * (and, with motion, counts up through it). It stays until the first tap or key, or `GIFT_MS`
   * with motion; under reduced motion only a tap or key puts it away (B5).
   */
  showGift(coins: number): void {
    this.endGift(false);
    this.gift.textContent = `+${coins} from the fireflies`;
    this.gift.hidden = false;
    // A big balance widens the coin pill: where the words would reach the gear, they shorten.
    const gear = this.settings.getBoundingClientRect(), chip = this.gift.getBoundingClientRect();
    if (chip.width > 0 && chip.left < gear.right + 8) this.gift.textContent = `+${coins} gift`;
    const motion = this.root.dataset.motion === 'full';
    this.gift.classList.remove('ff-gift-in', 'ff-gift-out');
    void this.gift.offsetWidth;
    this.gift.classList.add('ff-gift-in');
    if (motion) {
      this.stopCount();
      const to = Number(this.coins.textContent);
      this.countUp(Math.max(0, to - coins), to);
      this.giftClock = frameClock(GIFT_MS, (run) => { if (run >= GIFT_MS) this.dismissGift(); });
    }
    window.addEventListener('pointerdown', this.dismissGift, true);
    window.addEventListener('keydown', this.dismissGift, true);
    // Pip dozed while you were away, until the gift is put away.
    this.scene?.emote('doze', true);
  }

  /** The gift goes: fading with motion, at once without (or when the island closes). */
  private endGift(fade: boolean): void {
    this.giftClock?.();
    this.giftClock = null;
    window.removeEventListener('pointerdown', this.dismissGift, true);
    window.removeEventListener('keydown', this.dismissGift, true);
    if (this.gift.hidden) return;
    // Put away (not closed with the island): Pip wakes with a wave.
    if (fade) this.scene?.emote('wave');
    // Motion turned off since it showed: no fade, whose end would never come.
    if (!fade || this.root.dataset.motion !== 'full') {
      this.gift.hidden = true;
      return;
    }
    this.gift.classList.remove('ff-gift-in');
    this.gift.classList.add('ff-gift-out');
  }

  /** The coin count rising from `from` to `to`; any other change to the coins lands it (`setCoins`). */
  private countUp(from: number, to: number): void {
    this.stopCount();
    this.countTo = to;
    this.coins.textContent = String(from);
    // On the frame clock, so the island's first bake doesn't use the count up unseen.
    this.countClock = frameClock(COUNT_MS, (run) => {
      const t = run / COUNT_MS;
      this.coins.textContent = String(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t >= 1) this.countClock = null;
    });
  }

  /** Lands a count still running on its balance. */
  private stopCount(): void {
    if (!this.countClock) return;
    this.countClock();
    this.countClock = null;
    this.coins.textContent = String(this.countTo);
  }

  /** A chapter stone's centre in viewport pixels, or null before the island is placed. */
  stoneCenter(index: number): { x: number; y: number } | null {
    const p = this.stonePoint(index);
    if (!p) return null;
    const r = this.root.getBoundingClientRect();
    return { x: r.left + p.x, y: r.top + p.y };
  }

  /**
   * The flight on demand (the chapter card's Start button): a firefly flies from stone `from` to
   * the next, which rings gold. Resolves as it lands; at once without motion or a next stone.
   */
  playFlight(from: number): Promise<void> {
    // Pip is glad, with motion or without.
    if (!this.root.hidden) this.scene?.emote('heart');
    if (this.root.dataset.motion !== 'full' || this.root.hidden || !this.stonePoint(from) || !this.stonePoint(from + 1)) return Promise.resolve();
    // One flight at a time: a pending one lands at once, so its promise never hangs.
    this.stopFlight();
    return new Promise((resolve) => this.fly(from, FLIGHT_ASKED, resolve));
  }

  /**
   * The move out to a chapter: the island zooms into stone `index` and fades, as its first garden
   * opens. Resolves when done; at once without motion.
   */
  zoomInto(index: number): Promise<void> {
    const p = this.stonePoint(index);
    if (!p || this.root.dataset.motion !== 'full' || this.root.hidden) return Promise.resolve();
    this.root.style.transformOrigin = `${p.x.toFixed(0)}px ${p.y.toFixed(0)}px`;
    const anim = this.root.animate(
      [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2.6)', opacity: 0 }],
      { duration: MOVE_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
    );
    this.zoom = anim;
    return new Promise((resolve) => {
      anim.onfinish = () => resolve();
      anim.oncancel = () => resolve();
    });
  }

  /** A stone's centre in the screen's own pixels (where its button sits). */
  private stonePoint(index: number): { x: number; y: number } | null {
    const s = this.island.stones[index];
    if (!s || !this.at) return null;
    const e = this.resolved?.tiles.get(`${s.i},${s.j}`)?.e ?? 0;
    const [fx, fy] = project(this.home, s.i + 0.5, s.j + 0.5, e + LANTERN.top / 2);
    return toScreen(this.at, fx, fy);
  }

  /** The stone flight: a firefly arcs from stone `from` to the next, which rings gold as it lands. */
  private fly(from: number, timing: typeof FLIGHT | typeof FLIGHT_ASKED, landed?: () => void): void {
    const a = this.stonePoint(from), b = this.stonePoint(from + 1);
    if (!a || !b) {
      landed?.();
      return;
    }
    this.landed = landed ?? null;
    const sprite = el('div', 'ff-flier ff-island-flier');
    sprite.setAttribute('aria-hidden', 'true');
    // Constant markup (firefly C), never game or player data.
    sprite.innerHTML = FIREFLY_SVG;
    this.root.append(sprite);
    // A gentle arc over the island, higher for a longer hop.
    const lift = 30 + Math.hypot(b.x - a.x, b.y - a.y) * 0.35;
    const cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - lift;
    const n = 24;
    const frames = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, u = 1 - t;
      const x = u * u * a.x + 2 * u * t * cx + t * t * b.x, y = u * u * a.y + 2 * u * t * cy + t * t * b.y;
      return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, opacity: i === 0 ? 0 : i === n ? 0.9 : 1 };
    });
    this.flightTimer = setTimeout(() => {
      this.flightTimer = null;
      const anim = sprite.animate(frames, { duration: timing.travel, easing: 'ease-in-out', fill: 'forwards' });
      this.flight = anim;
      const done = () => {
        sprite.remove();
        if (this.flight === anim) this.flight = null;
      };
      anim.oncancel = () => {
        done();
        this.land();
      };
      anim.onfinish = () => {
        done();
        const li = this.stones.children[from + 1];
        if (li instanceof HTMLElement) {
          li.dataset.landed = 'true';
          setTimeout(() => { delete li.dataset.landed; }, timing.land + 100);
        }
        // Let the gold ring land before moving on.
        if (this.landed) this.landTimer = setTimeout(() => { this.landTimer = null; this.land(); }, timing.land * 0.6);
      };
    }, timing.delay);
  }

  private stopFlight(): void {
    if (this.flightTimer) clearTimeout(this.flightTimer);
    this.flightTimer = null;
    if (this.landTimer) clearTimeout(this.landTimer);
    this.landTimer = null;
    this.flight?.cancel();
    this.flight = null;
    this.root.querySelectorAll('.ff-island-flier').forEach((n) => n.remove());
    this.land();
  }

  private land(): void {
    const done = this.landed;
    this.landed = null;
    done?.();
  }

  /**
   * The chapter list: always shown in a tall side panel; elsewhere a sheet in the card's place
   * (B9), whose Close (or Escape, or Chapters again) brings the card back. Opening it moves focus
   * into the sheet, since the card's button is covered.
   */
  private toggleList(open = this.root.dataset.list !== 'open'): void {
    this.root.dataset.list = open ? 'open' : 'closed';
    this.listButton.setAttribute('aria-expanded', String(open));
    this.list.hidden = !open && this.root.dataset.inline !== 'true';
    if (open) this.collapse();
    if (open && this.root.dataset.inline !== 'true') this.listClose.focus({ preventScroll: true });
  }

  /** Closes the sheet and gives focus back to Chapters. */
  private closeList(): void {
    this.toggleList(false);
    // As a pill the card has no Chapters button to come back to.
    if (this.root.dataset.card === 'pill') this.focusContinue();
    else this.listButton.focus({ preventScroll: true });
  }


  private chapterRow(c: ChapterView): HTMLLIElement {
    const li = el('li', 'ff-island-chapter');
    li.dataset.state = c.state;
    li.dataset.waiting = String(c.waiting);
    li.append(el('strong', undefined, c.title), el('span', undefined, this.stoneWords(c)));
    return li;
  }

  hide(): void {
    this.root.hidden = true;
    this.clearNote();
    this.endGift(false);
    this.stopCount();
    this.peek(null);
    this.stopLanding();
    this.stopFlight();
    this.stopWorld();
    this.resetZoom();
    this.stopGlide();
    this.drag = null;
    delete this.root.dataset.panning;
    this.zoom?.cancel();
    this.zoom = null;
    delete this.root.dataset.scene;
    // The canvases go with it: the board needs the memory more.
    this.scene?.destroy();
    this.scene = null;
  }

  setMotion(on: boolean): void {
    this.root.dataset.motion = on ? 'full' : 'reduced';
    this.scene?.setMotion(on);
    if (on) return;
    // The gift lands: the balance at once, and only a tap or key puts it away now.
    this.stopCount();
    this.giftClock?.();
    this.giftClock = null;
    this.stopLanding();
    this.stopFlight();
    // A world flight in the air cuts to its end; a glide lands where it was heading.
    this.scene?.endFlock();
    const to = this.glideTo;
    this.stopGlide();
    if (to) {
      this.pan = { x: to.x, y: to.y };
      this.z = to.z;
      this.zoomLive = false;
      this.applyPan();
    }
  }

  /** The card's name and glow count (after a stone's note). */
  private showName(): void {
    if (!this.view) return;
    this.title.textContent = this.view.name;
    this.count.textContent = `${this.view.glowing} of ${this.view.total} glow`;
  }

  private clearNote(): void {
    if (this.noteTimer !== null) clearTimeout(this.noteTimer);
    this.noteTimer = null;
  }

  private stoneWords(c: ChapterView): string {
    return c.state === 'lit' ? `${c.solved} of ${c.total} glowing`
      : c.waiting ? `${c.solved} of ${c.total} · a garden is waiting`
        : c.state === 'current' ? `${c.solved} of ${c.total} · you are here` : 'Still dark';
  }

  private stone(c: ChapterView, i: number): HTMLLIElement {
    const li = el('li', 'ff-island-stone-item');
    li.dataset.state = c.state;
    li.dataset.waiting = String(c.waiting);
    const b = el('button', 'ff-island-stone');
    b.type = 'button';
    b.dataset.state = c.state;
    b.setAttribute('aria-label', `${c.title}: ${this.stoneWords(c)}`);
    // A tap shows the stone's chapter in the title card for a moment, in place of the island's name
    // and glow count (the button's own label already says it, so nothing is announced).
    b.addEventListener('click', () => {
      this.clearNote();
      this.title.textContent = c.title;
      this.count.textContent = this.stoneWords(c);
      this.noteTimer = setTimeout(() => { this.noteTimer = null; this.showName(); }, STONE_NOTE_MS);
    });
    // The chapter's number, set on the lantern's window and leaning with it (its label says it already).
    const num = el('span', 'ff-island-stone-n', String(c.number));
    num.setAttribute('aria-hidden', 'true');
    b.append(num);
    li.dataset.index = String(i);
    li.append(b);
    return li;
  }

  private iconButton(className: string, name: 'book' | 'settings', label: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', className);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.append(icon(name));
    b.addEventListener('click', onClick);
    return b;
  }

  /** The chrome is laid out by CSS; the island fills the space it leaves. */
  private layout(): void {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (w === 0 || h === 0 || !this.scene) return;
    // Side by side only when there is room for the panel's 300 px and the island beside it.
    const split = w >= h * 1.2 && w >= 560;
    this.root.dataset.split = String(split);
    const card = this.fullCardRect(), acts = this.actions.getBoundingClientRect(), top = this.root.getBoundingClientRect();
    const pad = 8;
    // The island-to-island row sits under the island's space, which keeps clear of it.
    // Under the row, the name of the island in view (B6).
    const navH = this.nav.offsetHeight + NAV_NAME_H + 4;
    const area = split
      ? { x: pad, y: pad, w: Math.max(1, card.left - top.left - 2 * pad), h: Math.max(1, h - 2 * pad - navH) }
      : { x: pad, y: card.bottom - top.top + pad, w: w - 2 * pad, h: Math.max(1, acts.top - card.bottom - 2 * pad - navH) };
    this.space = area;
    this.nav.style.left = `${(area.x + area.w / 2).toFixed(0)}px`;
    this.nav.style.top = `${(area.y + area.h + 2).toFixed(0)}px`;
    // Wide, the chain shows beside the panel: the island, its bridge and the next island's near half.
    const content = islandContent(this.island);
    this.base = placeIsland(this.home, area, { w, h }, split ? chainContent(this.nextUp(), content) : content);
    const wasOut = this.zoomedOut();
    this.wholeZ = this.chainView().z;
    // When the whole chain already fits at the fitted zoom, there is nothing to zoom out to.
    this.mapButton.hidden = this.wholeZ > 0.98;
    // A resize while zoomed out (a phone turned) frames the whole chain afresh in the new space.
    if (wasOut && !this.glide && !this.pinch) {
      const v = this.mapView();
      this.pan = v.pan;
      this.z = v.z;
    } else this.z = this.clampZoom(this.z);
    this.applyPan();
    this.placeList(split && h >= LIST_INLINE_H);
    this.navNameAt = -1;
    this.placeNav(this.navNear());
  }

  /**
   * The card's box as it is when the home opens (Full): the island is fitted around that, whatever
   * state the card is in now, so a resize while it is collapsed or a pill fits the island the same.
   */
  private fullCardRect(): DOMRect {
    const state = this.root.dataset.card;
    if (state === 'full' || state === undefined) return this.card.getBoundingClientRect();
    this.root.dataset.card = 'full';
    this.pill.hidden = true;
    const r = this.card.getBoundingClientRect();
    this.root.dataset.card = state;
    this.pill.hidden = state !== 'pill';
    return r;
  }

  /**
   * The chapter list is as wide as the card, down to the buttons: inline it stands under the card,
   * as a sheet it takes the card's place.
   */
  private placeList(inline: boolean): void {
    this.root.dataset.inline = String(inline);
    // Inline, the list has no sheet to close: forget a sheet left open before a resize (its Close,
    // which may have focus, goes with it).
    if (inline && this.root.dataset.list === 'open') {
      const had = document.activeElement instanceof Node && this.list.contains(document.activeElement);
      this.toggleList(false);
      if (had) this.focusContinue();
    }
    this.list.hidden = !inline && this.root.dataset.list !== 'open';
    const top = this.root.getBoundingClientRect(), card = this.card.getBoundingClientRect(), acts = this.actions.getBoundingClientRect();
    const y = (inline ? card.bottom + 8 : card.top) - top.top;
    this.list.style.left = `${(card.left - top.left).toFixed(0)}px`;
    this.list.style.top = `${y.toFixed(0)}px`;
    this.list.style.width = `${card.width.toFixed(0)}px`;
    this.list.style.maxHeight = `${Math.max(80, acts.top - top.top - 10 - y).toFixed(0)}px`;
  }

  /** The middle of the next island up the chain, in frame pixels from the current island's origin, or null at the top. */
  private nextUp(): { x: number; y: number } | null {
    if (!CHAIN[this.current + 1]) return null;
    const [x, y] = chainCentre(this.current + 1, this.frame);
    return { x: x - this.home.ox, y: y - this.home.oy };
  }

  /** The chain's states, with islands a world flight has reached since the island opened. */
  private chainStates(): ChainState[] {
    return chainStates(this.current).map((st, n) => (this.arrived.has(n) && st === 'planned' ? 'reached' : st));
  }

  /** The pan that centres chain island `n` (frame pixels). */
  private panTo(n: number): { x: number; y: number } {
    const [x0, y0] = chainCentre(this.current, this.frame), [x, y] = chainCentre(n, this.frame);
    return { x: x0 - x, y: y0 - y };
  }

  /** The pan, kept between the chain's first and last islands (plus a little). */
  private clampPan(p: { x: number; y: number }): { x: number; y: number } {
    const ends = CHAIN.map((_, n) => this.panTo(n));
    const xs = ends.map((e) => e.x), ys = ends.map((e) => e.y);
    const slack = PAN_SLACK / ((this.base?.k ?? 1) * this.z);
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo - slack, Math.min(hi + slack, v));
    return { x: clamp(p.x, Math.min(...xs), Math.max(...xs)), y: clamp(p.y, Math.min(...ys), Math.max(...ys)) };
  }

  /** Moves the chain by the pan: the canvas, the stones, the "???" pill follow. */
  private applyPan(): void {
    if (!this.base || !this.scene) return;
    this.pan = this.clampPan(this.pan);
    const at = viewPlacement(this.base, this.pan, this.z, this.mid());
    const moved = !this.at || this.at.x !== at.x || this.at.y !== at.y || this.at.k !== at.k;
    this.at = at;
    this.scene.place(at, { live: this.zoomLive });
    const zoomed = this.zoomedOut() ? 'out' : 'in';
    if (this.root.dataset.zoomed !== zoomed) {
      // The stones and spots hide zoomed out: focus on one moves to the map button, still on screen.
      if (zoomed === 'out' && document.activeElement instanceof Node && (this.stones.contains(document.activeElement) || this.spots.contains(document.activeElement))) {
        this.mapButton.focus({ preventScroll: true });
      }
      this.root.dataset.zoomed = zoomed;
    }
    // A piece in the air was drawn where the island was: a move lands it at once.
    if (moved) this.stopLanding();
    this.placeStones();
    this.placeSpots();
    this.placeChrome();
  }

  /** The "???" pill over the mystery islet, and the card naming the island nearest the middle when it isn't the current one. */
  private placeChrome(): void {
    const at = this.at, base = this.base;
    if (!at || !base) return;
    const m = CHAIN.findIndex((c) => c.mystery);
    if (m >= 0) {
      const c = CHAIN[m]!;
      const [fx, fy] = project(this.frame, c.at.i + 1.5, c.at.j + 1.5, c.at.z + 44);
      const p = toScreen(at, fx, fy);
      // Only inside the island's space, below the card's pill: never over the title card, the coins or a side panel.
      this.mystery.hidden = p.y < (base.skyTop ?? 0) + 52 || p.x < 24 || p.x > (base.skyRight ?? base.w) - 24 || p.y > base.h - 24;
      this.mystery.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
    }
    const mid = this.mid();
    let near = this.current, best = Infinity;
    CHAIN.forEach((_, n) => {
      const [x, y] = chainCentre(n, this.frame), p = toScreen(at, x, y);
      const d = Math.hypot(p.x - mid.x, p.y - mid.y);
      if (d < best) { best = d; near = n; }
    });
    // Zoomed out the whole chain is in view, so none is nearest: keep the island looked at last
    // (the map button comes back to it) and name none.
    const out = this.zoomedOut();
    if (out) near = this.navNear();
    const show = near !== this.current && !out;
    this.root.dataset.near = String(near);
    this.placeNav(near);
    if (show) {
      const name = chainName(near), words = chainWords(near, this.chainStates()[near], this.current);
      if (this.pillKey !== `${name} ${words}`) {
        this.pillKey = `${name} ${words}`;
        // The space keeps the two apart for screen readers; the words sit on their own line.
        this.pill.replaceChildren(`${name} `, el('span', 'ff-home-pill-words', words));
      }
    }
    this.setCardState(show ? 'pill' : this.collapsed ? 'collapsed' : 'full');
  }

  /**
   * The card's state (B0): full as the home opens, collapsed once the player looks around, a pill
   * naming another island while it is the one in the middle. The island is fitted once, around the
   * full card, so a smaller card never moves it.
   */
  private setCardState(state: 'full' | 'collapsed' | 'pill'): void {
    if (this.root.dataset.card === state) return;
    const inline = this.root.dataset.inline === 'true', focus = document.activeElement;
    // The pill drops the card's buttons and the inline list: focus on one moves to the main button.
    if (state === 'pill' && focus instanceof Node && (this.card.contains(focus) || (inline && this.list.contains(focus)))) this.focusContinue();
    this.root.dataset.card = state;
    this.pill.hidden = state !== 'pill';
    // The inline list stands under the card, whose height just changed (the pill hides it).
    if (inline && state !== 'pill') this.placeList(true);
  }

  /** The player has looked around: the card drops its news for the rest of this visit. */
  private collapse(): void {
    if (this.collapsed) return;
    this.collapsed = true;
    if (this.root.dataset.card === 'full') this.setCardState('collapsed');
  }

  /** A spot's button or the coin chip's sprout: the plant sheet opens over a collapsed card. */
  private plant(id: string): void {
    this.collapse();
    this.handlers.plant(id);
  }

  /** Drag the chain to look around, from open sky or from a stone; it glides on after a fling when motion is on. */
  private watchDrag(): void {
    const r = this.root;
    r.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.base || !(e.target instanceof Node)) return;
      if (!this.stage.contains(e.target) && !this.stones.contains(e.target) && !this.spots.contains(e.target)) return;
      // Fingers only: a mouse's pointerup outside the window may never come, and it never pinches.
      if (e.pointerType === 'touch') this.touches.set(e.pointerId, this.local(e));
      // A second finger down: a pinch takes over from the drag, about the fingers' midpoint.
      if (this.touches.size === 2 && !this.pinch) {
        this.stopGlide();
        this.collapse();
        const [a, b] = [...this.touches.values()] as [Pt, Pt];
        this.pinch = { ids: [...this.touches.keys()], d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z: this.z, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, pan: { ...this.pan } };
        // Both fingers are down now (each leaves `touches` on its pointerup or pointercancel).
        for (const id of this.touches.keys()) if (!r.hasPointerCapture(id)) r.setPointerCapture(id);
        this.drag = null;
        this.root.dataset.panning = 'true';
        return;
      }
      if (this.drag || this.pinch) return;
      this.stopGlide();
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y, t: performance.now(), vx: 0, vy: 0, moved: false };
    });
    r.addEventListener('pointermove', (e) => {
      if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, this.local(e));
      const pinch = this.pinch;
      if (pinch && this.base) {
        const a = this.touches.get(pinch.ids[0]!), b = this.touches.get(pinch.ids[1]!);
        if (!a || !b) return;
        const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const z = this.clampZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
        // Zoom about where the pinch began, then follow the midpoint as it moves.
        const pan = zoomAbout(this.base, pinch.pan, pinch.z, this.mid(), z, pinch.mid);
        this.pan = panBy(this.base, pan, z, m.x - pinch.mid.x, m.y - pinch.mid.y);
        this.z = z;
        this.zoomLive = true;
        this.applyPan();
        return;
      }
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < DRAG_START) return;
        d.moved = true;
        this.collapse();
        // From here it is a drag: the root keeps the pointer, and the stone it began on gets no click.
        r.setPointerCapture(e.pointerId);
        this.root.dataset.panning = 'true';
      }
      const now = performance.now(), dt = Math.max(1, now - d.t), k = (this.base?.k ?? 1) * this.z;
      const nx = d.px + dx / k, ny = d.py + dy / k, prev = this.pan;
      this.pan = { x: nx, y: ny };
      this.applyPan();
      // Past an end the pan holds: move the drag's anchor with it, so turning back moves at once.
      d.px += this.pan.x - nx;
      d.py += this.pan.y - ny;
      // A smoothed velocity of what actually moved, in frame pixels per millisecond, for the glide.
      d.vx = d.vx * 0.6 + ((this.pan.x - prev.x) / dt) * 0.4;
      d.vy = d.vy * 0.6 + ((this.pan.y - prev.y) / dt) * 0.4;
      d.t = now;
    });
    // A drag that began on a stone ends in a click on it: swallow that one click.
    r.addEventListener('click', (e) => {
      if (!this.dragged) return;
      this.dragged = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    const end = (e: PointerEvent) => {
      this.touches.delete(e.pointerId);
      if (this.pinch) {
        // The pinch ends as one of its two fingers lifts (a third finger's lift changes nothing);
        // the fingers left down start nothing, no jump to a drag or to a pinch of another pair.
        if (this.pinch.ids.includes(e.pointerId)) {
          this.pinch = null;
          this.zoomLive = false;
          delete this.root.dataset.panning;
          this.dragged = true;
          setTimeout(() => { this.dragged = false; }, 0);
          this.applyPan();
        }
        return;
      }
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      delete this.root.dataset.panning;
      // The click that follows a drag (if any comes) lands in the same task; forget it after.
      if (d.moved) {
        this.dragged = true;
        setTimeout(() => { this.dragged = false; }, 0);
      }
      if (d.moved && this.root.dataset.motion === 'full' && performance.now() - d.t < 80) this.fling(d.vx, d.vy);
    };
    r.addEventListener('pointerup', end);
    r.addEventListener('pointercancel', end);
  }

  /** Arrow keys look around the chain; Home looks back at the current island. */
  private key(e: KeyboardEvent): void {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.target instanceof Node && this.list.contains(e.target)) return;
    const step: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const v = step[e.key];
    if (v) {
      e.preventDefault();
      this.collapse();
      this.stopGlide();
      const step = PAN_STEP / ((this.base?.k ?? 1) * this.z);
      this.pan = { x: this.pan.x + v[0] * step, y: this.pan.y + v[1] * step };
      this.applyPan();
    } else if (e.key === 'Home') {
      e.preventDefault();
      this.collapse();
      this.lookAt(this.current);
    }
  }

  /** Centres chain island `n` at the fitted zoom: a short glide with motion, a cut without. */
  private lookAt(n: number, ms = FLY_MS): void {
    this.panGlide(this.panTo(n), this.root.dataset.motion === 'full' ? ms : 0, 1);
  }

  /** Eases the pan to `target`, and the zoom to `z`, over `ms` (0: at once). */
  private panGlide(target: { x: number; y: number }, ms: number, z = this.z): void {
    this.stopGlide();
    this.glideTo = { ...target, z };
    if (ms <= 0) {
      this.pan = target;
      this.z = z;
      this.zoomLive = false;
      this.applyPan();
      this.glideTo = null;
      return;
    }
    const from = { ...this.pan }, z0 = this.z, t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms), e = p * p * (3 - 2 * p);
      this.pan = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e };
      this.z = z0 + (z - z0) * e;
      // A zoom glide scales the bakes on the way and rebakes once, as it lands.
      this.zoomLive = z !== z0 && p < 1;
      this.applyPan();
      this.glide = p < 1 ? requestAnimationFrame(step) : 0;
      if (!this.glide) {
        this.glideTo = null;
        this.flyTarget = null;
      }
    };
    this.glide = requestAnimationFrame(step);
  }

  /** The glide after a fling: the velocity fades until it stops. */
  private fling(vx: number, vy: number): void {
    this.stopGlide();
    let t = performance.now();
    const step = () => {
      const now = performance.now(), dt = Math.min(48, now - t);
      t = now;
      const before = this.pan;
      this.pan = { x: before.x + vx * dt, y: before.y + vy * dt };
      this.applyPan();
      const decay = Math.pow(0.9, dt / 16);
      vx *= decay;
      vy *= decay;
      // Stop at rest, or against the chain's ends.
      const stuck = this.pan.x === before.x && this.pan.y === before.y;
      this.glide = Math.hypot(vx, vy) > 0.02 && !stuck ? requestAnimationFrame(step) : 0;
    };
    this.glide = requestAnimationFrame(step);
  }

  private stopGlide(): void {
    if (this.glide) cancelAnimationFrame(this.glide);
    this.glide = 0;
    this.glideTo = null;
    this.flyTarget = null;
    // A zoom glide cut short settles where it is (the scene rebakes at that size).
    if (this.zoomLive && !this.pinch && !this.wheelTimer) {
      this.zoomLive = false;
      this.applyPan();
    }
  }

  /**
   * The world flight (assumption 10): the fireflies of island `from` rise and build the bridge to
   * the next island plank by plank as they stream across; it lights, the next island sharpens as
   * they land, and the camera settles on it. Resolves once settled; under reduced motion it cuts to that end at once.
   */
  playWorldFlight(from: number): Promise<void> {
    const to = from + 1, next = CHAIN[to], scene = this.scene;
    if (!scene || !this.base || this.root.hidden || !next || next.mystery) return Promise.resolve();
    this.stopFlight();
    this.stopWorld();
    const token = ++this.world;
    this.root.dataset.worldFlight = 'flying';
    // The spots hide while the camera flies: focus on one moves off it.
    if (document.activeElement instanceof Node && this.spots.contains(document.activeElement)) this.spotFocusAway();
    return new Promise((done) => {
      // Kept so a flight ended early (hidden, shown afresh, replaced) still resolves.
      this.worldDone = done;
      const resolve = () => {
        if (this.worldDone === done) this.worldDone = null;
        done();
      };
      const land = () => {
        if (token !== this.world || !this.scene) return resolve();
        if (this.worldTimer) clearTimeout(this.worldTimer);
        this.worldTimer = null;
        this.builtInto.add(to);
        this.arrived.add(to);
        this.root.dataset.bridge = 'built';
        this.setBodies();
        const motion = this.root.dataset.motion === 'full';
        this.panGlide(this.panTo(to), motion ? WORLD_FLIGHT.settle : 0);
        this.root.dataset.worldFlight = 'landed';
        if (!motion) return resolve();
        this.worldTimer = setTimeout(() => { this.worldTimer = null; resolve(); }, WORLD_FLIGHT.settle);
      };
      if (this.root.dataset.motion !== 'full') return land();
      // The camera follows the flock to the bridge's middle as it crosses.
      const path = flightPath(from, this.frame);
      const mid = path[Math.floor(path.length / 2)];
      if (mid) {
        const [cx, cy] = chainCentre(this.current, this.frame);
        this.panGlide({ x: cx - mid[0], y: cy - mid[1] }, WORLD_FLIGHT.travel);
      }
      // The bridge is built as they cross: the baked ghost line stays under the planks laid so far.
      const bridge = BRIDGES.find((x) => x.from === from && x.to === to);
      const build = bridge ? (p: number) => bridgeShapes(this.frame, bridge, (p - BUILD.from) / (BUILD.to - BUILD.from)) : undefined;
      this.root.dataset.bridge = 'building';
      const count = Math.max(6, Math.min(14, this.view?.glowing ?? 6));
      scene.flyFlock(path, count, WORLD_FLIGHT.travel, land, build);
    });
  }

  /** Ends a world flight in the air without landing it (the island is shown afresh or hidden). */
  private stopWorld(): void {
    this.world++;
    if (this.worldTimer) clearTimeout(this.worldTimer);
    this.worldTimer = null;
    this.scene?.endFlock();
    const done = this.worldDone;
    this.worldDone = null;
    done?.();
    delete this.root.dataset.bridge;
  }

  private setBodies(): void {
    if (!this.scene || !this.sceneState) return;
    this.sceneState = { ...this.sceneState, bodies: chainBodies(this.chainStates(), this.current, this.builtInto, this.view?.otherPlanting, undefined, this.view?.friends) };
    this.scene.set(this.sceneState);
  }

  /** A pointer's place in the home's own pixels. */
  private local(e: { clientX: number; clientY: number }): Pt {
    const r = this.root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  /** Where the current island's middle sits before any pan or zoom: the middle of its space. */
  private mid(): Pt {
    const base = this.base;
    if (!base) return { x: 0, y: 0 };
    const [cx, cy] = chainCentre(this.current, this.frame);
    return toScreen(base, cx, cy);
  }

  /** The zoom that fits the whole chain in the island's space, and the frame point it centres on. */
  private chainView(): { z: number; centre: Pt } {
    if (!this.base || !this.space) return { z: 1, centre: { x: 0, y: 0 } };
    // Each island's own content, around where it sits in the frame.
    const boxes = CHAIN.map((c, n) => {
      const [x, y] = chainOrigin(n, this.frame), k = islandContent(c.island);
      return { left: x + k.left, right: x + k.right, top: y + k.top, bottom: y + k.bottom };
    });
    return chainFit(this.base, this.space, boxes);
  }

  private clampZoom(z: number): number {
    return Math.max(this.wholeZ, Math.min(1, z));
  }

  /**
   * Whether zoom `z` counts as zoomed out: past half way from the fitted island to the whole
   * chain, as this screen fits it (on a big screen the whole chain may fit at 0.94). Never when
   * the whole chain already fits.
   */
  private zoomedOut(z = this.z): boolean {
    return this.wholeZ <= 0.98 && z < (1 + this.wholeZ) / 2;
  }

  /** The whole chain in view: its zoom, and the pan that puts its middle on the space's middle. */
  private mapView(): { pan: Pt; z: number } {
    const whole = this.chainView();
    const [cx, cy] = chainCentre(this.current, this.frame);
    if (!this.base || !this.space) return { pan: this.pan, z: whole.z };
    // Wide, the island rests left of the space's middle: the frame point on `mid` is then the
    // chain's middle less the gap between the two, at that zoom.
    const m = this.mid(), kz = this.base.k * whole.z;
    const sx = this.space.x + this.space.w / 2, sy = this.space.y + this.space.h / 2;
    const on = { x: whole.centre.x - (sx - m.x) / kz, y: whole.centre.y - (sy - m.y) / kz };
    return { pan: { x: cx - on.x, y: cy - on.y }, z: whole.z };
  }

  /** Back to the fitted zoom, with nothing mid-gesture. */
  private resetZoom(): void {
    if (this.wheelTimer) clearTimeout(this.wheelTimer);
    this.wheelTimer = null;
    this.touches.clear();
    this.pinch = null;
    this.z = 1;
    this.zoomLive = false;
  }

  /** Flies to chain island `n`: centred, at the fitted zoom. */
  private flyTo(n: number): void {
    if (!CHAIN[n] || !this.base) return;
    this.collapse();
    this.lookAt(n, FLY_MS);
    // Set after the glide starts (starting it clears the last one's target); none once it has cut.
    this.flyTarget = this.glide ? n : null;
  }

  /** Where prev and next step from: the island a glide is heading for, else the one nearest the middle. */
  private navFrom(): number {
    return this.flyTarget ?? this.navNear();
  }

  /** The map button: out to the whole chain, or back in to the island nearest the middle. */
  private toggleMap(): void {
    if (!this.base) return;
    this.collapse();
    const motion = this.root.dataset.motion === 'full';
    // Pressed mid-glide, it goes by where the glide is heading: out again means back in.
    if (!this.zoomedOut(this.glideTo?.z ?? this.z)) {
      const v = this.mapView();
      this.panGlide(v.pan, motion ? MAP_MS : 0, v.z);
    } else {
      this.lookAt(this.navNear(), MAP_MS);
    }
  }

  private buildNav(): void {
    this.nav.setAttribute('aria-label', 'Islands');
    const button = (b: HTMLButtonElement, name: 'prev' | 'forward' | 'map', label: string, onClick: () => void) => {
      b.type = 'button';
      b.append(icon(name));
      b.setAttribute('aria-label', label);
      b.addEventListener('click', onClick);
    };
    button(this.navPrev, 'prev', 'Back down the chain', () => this.flyTo(this.navFrom() - 1));
    button(this.navNext, 'forward', 'On up the chain', () => this.flyTo(this.navFrom() + 1));
    button(this.mapButton, 'map', 'The whole chain', () => this.toggleMap());
    this.mapButton.setAttribute('aria-pressed', 'false');
    this.navDots.replaceChildren(...CHAIN.map((c, n) => {
      const b = el('button', 'ff-island-nav-dot');
      b.type = 'button';
      if (c.mystery) b.dataset.mystery = '';
      b.dataset.index = String(n);
      return b;
    }));
    this.watchDots();
    // The dots' own labels name them for screen readers; this line is for the eye.
    this.navName.setAttribute('aria-hidden', 'true');
    this.nav.append(this.navPrev, this.navDots, this.navNext, this.mapButton, this.navName);
  }

  /** A tap on a dot flies there; a long press shows its name instead, and flies nowhere (B6). */
  private watchDots(): void {
    const dotOf = (e: Event) => {
      const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.ff-island-nav-dot') : null;
      return b ? Number(b.dataset.index) : null;
    };
    const cancel = () => {
      if (this.hold !== null) clearTimeout(this.hold);
      this.hold = null;
    };
    // However the press ends (lifted, slid off the row, taken by the browser), a name it showed
    // stays a moment more, and only the click it ends in, if one comes at once, is swallowed.
    const release = () => {
      cancel();
      const n = this.peeked;
      if (n === null) return;
      this.peek(n, PEEK_HOLD_MS);
      setTimeout(() => { if (this.peeked === n) this.peeked = null; }, 0);
    };
    const d = this.navDots;
    d.addEventListener('pointerdown', (e) => {
      const n = dotOf(e);
      if (e.button !== 0 || n === null) return;
      this.peeked = null;
      cancel();
      this.holdDot = n;
      this.hold = setTimeout(() => {
        this.hold = null;
        this.peeked = n;
        this.peek(n);
      }, PEEK_MS);
    });
    // Sliding onto another dot is no longer holding the first.
    d.addEventListener('pointerover', (e) => { if (this.hold !== null && dotOf(e) !== this.holdDot) cancel(); });
    d.addEventListener('pointerup', release);
    d.addEventListener('pointercancel', release);
    d.addEventListener('pointerleave', release);
    // A long press on a phone would open the browser's own menu.
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('click', (e) => {
      const n = dotOf(e);
      if (n === null) return;
      // A key's click (detail 0) is never the end of a long press.
      if (e.detail !== 0 && this.peeked === n) this.peeked = null;
      else this.flyTo(n);
    });
  }

  /** Names dot `n` under the row (null: the dot in view again); after `ms`, the one in view again. */
  private peek(n: number | null, ms?: number): void {
    if (this.peekTimer !== null) clearTimeout(this.peekTimer);
    this.peekTimer = ms === undefined ? null : setTimeout(() => this.peek(null), ms);
    if (this.navPeek === n) return;
    this.navPeek = n;
    this.placeNav(this.navNear());
  }

  /** The island nearest the middle, as the last pan left it. */
  private navNear(): number {
    return Number(this.root.dataset.near ?? this.current);
  }

  /** The dots follow the island nearest the middle; the island in play's dot is ringed. */
  private placeNav(near: number): void {
    const states = this.chainStates();
    [...this.navDots.children].forEach((b, n) => {
      if (!(b instanceof HTMLButtonElement)) return;
      const label = `${chainName(n)} · ${n === this.current ? 'your island' : chainWords(n, states[n], this.current)}`;
      if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
      b.toggleAttribute('data-home', n === this.current);
      if (n === near) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    const from = this.flyTarget ?? near;
    for (const [b, off] of [[this.navPrev, from <= 0], [this.navNext, from >= CHAIN.length - 1]] as const) {
      // An arrow that has just reached the end hands its focus to the dot it reached.
      if (off && document.activeElement === b) (this.navDots.children[from] as HTMLElement | undefined)?.focus({ preventScroll: true });
      b.disabled = off;
    }
    const out = String(this.zoomedOut());
    if (this.mapButton.getAttribute('aria-pressed') !== out) this.mapButton.setAttribute('aria-pressed', out);
    // The name under the dot in view (or the one long-pressed), measured only when that dot changes.
    const named = this.navPeek ?? near, dot = this.navDots.children[named];
    if (named !== this.navNameAt && dot instanceof HTMLElement) {
      this.navNameAt = named;
      this.navName.textContent = chainName(named);
      this.navName.style.left = `${(dot.offsetLeft + dot.offsetWidth / 2).toFixed(0)}px`;
    }
    this.navName.toggleAttribute('data-peek', this.navPeek !== null);
  }

  /** Ctrl-scroll (and a trackpad's pinch) zooms about the cursor; a plain scroll pans. */
  private watchWheel(): void {
    this.root.addEventListener('wheel', (e) => {
      if (!this.base || !(e.target instanceof Node)) return;
      if (!this.stage.contains(e.target) && !this.stones.contains(e.target) && !this.spots.contains(e.target)) return;
      e.preventDefault();
      this.collapse();
      const line = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.root.clientHeight : 1;
      const dx = e.deltaX * line, dy = e.deltaY * line;
      if (!e.ctrlKey) {
        this.stopGlide();
        this.pan = panBy(this.base, this.pan, this.z, -dx, -dy);
        this.applyPan();
        return;
      }
      if (this.wheelTimer) clearTimeout(this.wheelTimer);
      // Set first, so stopping a glide here doesn't settle a zoom this wheel carries on.
      this.wheelTimer = setTimeout(() => {
        this.wheelTimer = null;
        this.zoomLive = false;
        this.applyPan();
      }, WHEEL_SETTLE_MS);
      this.stopGlide();
      const z = this.clampZoom(this.z * Math.exp(-dy * 0.004));
      this.pan = zoomAbout(this.base, this.pan, this.z, this.mid(), z, this.local(e));
      this.z = z;
      this.zoomLive = true;
      this.applyPan();
    }, { passive: false });
  }

  /** A tap on an island (not a stone or a spot) flies there, unless it is already centred and close. */
  private watchTap(): void {
    this.root.addEventListener('click', (e) => {
      const at = this.at;
      if (!at || !(e.target instanceof Node) || !this.stage.contains(e.target)) return;
      const p = this.local(e), fx = (p.x - at.x) / at.k, fy = (p.y - at.y) / at.k;
      const best = chainTapTarget(fx, fy, this.frame);
      if (best === null) return;
      if (best === Number(this.root.dataset.near) && !this.zoomedOut()) return;
      this.flyTo(best);
    });
  }

  /** Chain island `n`'s middle in the home's pixels, or null before the island is placed (for tests). */
  islandPoint(n: number): Pt | null {
    if (!this.at || !CHAIN[n]) return null;
    const [x, y] = chainCentre(n, this.frame);
    return toScreen(this.at, x, y);
  }

  /** The camera's zoom, the island nearest the middle, and the scene's blurred bakes so far (for tests). */
  get camera(): { z: number; near: number; live: boolean; blurBakes: number } {
    return { z: this.z, near: this.navNear(), live: this.zoomLive, blurBakes: this.scene?.blurBakes ?? 0 };
  }

  private placeStones(): void {
    if (!this.at) return;
    const k = this.at.k.toFixed(3);
    [...this.stones.children].forEach((li, i) => {
      // The button covers the stone: centred half way up it.
      const p = this.stonePoint(i);
      if (!p || !(li instanceof HTMLElement)) return;
      li.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      li.style.setProperty('--ff-stone-k', k);
    });
  }
}
