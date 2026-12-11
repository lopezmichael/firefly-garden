import type { HomeWords } from '../state/home.ts';
import { ROSE_BED_ISLAND } from '../state/island/rose-bed.ts';
import { resolveIsland } from '../state/island/types.ts';
import type { Planted, ResolvedIsland } from '../state/island/types.ts';
import { readColors } from '../view/island/bake.ts';
import type { Colors } from '../view/island/bake.ts';
import { fireflyAnchors, placeIsland, toScreen } from '../view/island/fit.ts';
import { project } from '../view/island/geo.ts';
import { drawIsland, ISLAND_FRAME } from '../view/island/island.ts';
import { IslandScene } from '../view/island/scene.ts';
import type { Placement, StoneState } from '../view/island/scene.ts';
import { FIREFLY_SVG } from './flight.ts';
import { coin, icon } from './icons.ts';

/**
 * The island home (docs/plans/2026-12-11-island-home.md): shown on every launch and whenever the
 * player leaves a board, over everything; it is the garden map too. The Rose Bed's island lives
 * behind (`view/island/scene.ts`); over it the title card (the island's name, Pip's words, how many
 * gardens glow), settings, the coins, the chapter stones as buttons, the chapter list, Continue and
 * the journal. A newly finished chapter's firefly flies from its stone to the next. Text is set
 * with textContent; the only markup is icons and the constant firefly.
 */

export interface ChapterView {
  readonly title: string;
  readonly solved: number;
  readonly total: number;
  readonly state: StoneState;
  /** A garden left unfinished in this chapter is waiting. */
  readonly waiting: boolean;
}

export interface IslandView {
  readonly words: HomeWords;
  readonly coins: number;
  readonly motion: boolean;
  /** The island's name, as the title card shows it ("The Rose Bed"). */
  readonly name: string;
  readonly glowing: number;
  readonly total: number;
  readonly chapters: readonly ChapterView[];
  readonly planted: Planted;
  /** Every garden glows: Continue is disabled and focus goes to Settings. */
  readonly finished: boolean;
  /** A newly finished chapter (its stone's index) whose firefly flies to the next stone now, or null. */
  readonly flyFrom: number | null;
}

export interface IslandHandlers {
  go(): void;
  journal(): void;
  settings(): void;
}

/** The moves between the board and the island at a chapter's end (the board shrinking in, the zoom). */
export const MOVE_MS = 900;
/** The stone flight: a wait, the trip, then the landing ring. */
const FLIGHT = { delay: 500, travel: 2600, land: 900 } as const;
/** The same flight when the player asked for it (Start chapter N): no wait, a quicker trip. */
const FLIGHT_ASKED = { delay: 150, travel: 1500, land: 900 } as const;
/** Split screens at least this tall show the chapter list in the panel; others open it as a sheet. */
const LIST_INLINE_H = 600;

/** How long a tapped stone's chapter shows in the title card before Pip's words come back. */
const STONE_NOTE_MS = 3200;
/** Where Pip hovers: by the cottage door, in frame pixels. */
const PIP = { x: 186, y: 102 } as const;
/** A stone's height above its tile (the kit's standing stone). */
const STONE_TOP = 15;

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
  private readonly say = el('div', 'ff-home-say');
  private readonly sayTitle = el('p', 'ff-home-say-title');
  private readonly sayLine = el('p', 'ff-home-say-line');
  private readonly count = el('p', 'ff-home-count');
  private readonly listButton = el('button', 'ff-island-list-btn', 'Chapters');
  private readonly list = el('ol', 'ff-island-chapters');
  private readonly settings: HTMLButtonElement;
  private readonly coins = el('span', 'ff-home-coins-n');
  private readonly coinPill = el('div', 'ff-home-coins');
  private readonly stones = el('ol', 'ff-island-stones');
  private readonly actions = el('div', 'ff-home-actions');
  private readonly go = el('button', 'ff-home-go');
  private readonly goLabel = el('span', 'ff-home-go-label');
  private readonly goSub = el('span', 'ff-home-go-sub');
  private readonly handlers: IslandHandlers;
  private colors: Colors | null = null;
  private scene: IslandScene | null = null;
  private view: IslandView | null = null;
  private at: Placement | null = null;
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
    this.root.setAttribute('aria-labelledby', 'ff-home-title');
    this.title.id = 'ff-home-title';

    const words = el('div', 'ff-home-say-words');
    words.append(this.sayTitle, this.sayLine);
    this.say.append(words);
    // Pip's line changes with each launch; it is read once, as the screen opens.
    this.say.setAttribute('role', 'status');
    const countRow = el('div', 'ff-home-count-row');
    this.listButton.type = 'button';
    this.listButton.id = 'ff-island-list-btn';
    this.list.id = 'ff-island-chapters';
    this.list.setAttribute('aria-labelledby', 'ff-island-list-btn');
    this.listButton.setAttribute('aria-controls', this.list.id);
    this.listButton.setAttribute('aria-expanded', 'false');
    this.listButton.addEventListener('click', () => this.toggleList());
    countRow.append(this.count, this.listButton);
    this.card.append(this.title, this.say, countRow);
    this.list.hidden = true;

    this.coinPill.append(coin(), this.coins);
    this.go.type = 'button';
    this.go.append(this.goLabel, this.goSub);
    this.go.addEventListener('click', () => this.handlers.go());
    const journal = this.iconButton('ff-home-icon', 'book', 'Garden journal', () => this.handlers.journal());
    this.settings = this.iconButton('ff-home-icon ff-island-gear', 'settings', 'Settings', () => this.handlers.settings());
    this.actions.append(this.go, journal);
    this.stones.setAttribute('aria-label', 'Chapter stones');
    this.root.append(this.stage, this.stones, this.settings, this.coinPill, this.card, this.list, this.actions);
    // Escape closes the chapter sheet (never the inline panel).
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.root.dataset.list === 'open') {
        e.stopPropagation();
        this.toggleList(false);
        this.listButton.focus({ preventScroll: true });
      }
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

  show(view: IslandView): void {
    this.view = view;
    this.clearNote();
    this.title.textContent = view.name;
    this.showWords();
    this.count.textContent = `${view.glowing} of ${view.total} glow`;
    this.goLabel.textContent = view.words.go;
    this.goSub.textContent = view.words.sub;
    this.coins.textContent = String(view.coins);
    this.coinPill.setAttribute('aria-label', `${view.coins} coins`);
    this.stones.replaceChildren(...view.chapters.map((c, i) => this.stone(c, i)));
    this.list.replaceChildren(...view.chapters.map((c) => this.chapterRow(c)));
    this.go.disabled = view.finished;
    this.stopFlight();
    this.zoom?.cancel();
    this.zoom = null;
    this.toggleList(false);
    this.root.hidden = false;
    this.root.dataset.motion = view.motion ? 'full' : 'reduced';
    if (!this.scene) {
      this.colors ??= readColors();
      this.scene = new IslandScene(this.stage, this.colors);
      this.scene.setVisible(!document.hidden);
    }
    this.scene.setMotion(view.motion);
    const r = resolveIsland(ROSE_BED_ISLAND, view.planted);
    this.resolved = r;
    this.scene.set({
      frame: ISLAND_FRAME,
      shapes: drawIsland(r, { stones: true }),
      stones: ROSE_BED_ISLAND.stones.map((s, i) => {
        const e = r.tiles.get(`${s.i},${s.j}`)?.e ?? 0;
        const [x, y] = project(ISLAND_FRAME, s.i + 0.5, s.j + 0.5, e + STONE_TOP);
        return { x, y, state: view.chapters[i]?.state ?? 'dark' };
      }),
      fireflies: fireflyAnchors(ROSE_BED_ISLAND, ISLAND_FRAME, view.glowing),
      pip: PIP,
    });
    this.root.dataset.scene = 'ready';
    this.layout();
    this.focusContinue();
    // A chapter finished since the island last showed it: its firefly flies on to the next stone.
    if (view.flyFrom !== null && view.motion) this.fly(view.flyFrom, FLIGHT);
  }

  /** Continue, or Settings when Continue is disabled because every garden glows. */
  focusContinue(): void {
    (this.go.disabled ? this.settings : this.go).focus({ preventScroll: true });
  }

  /** The coin pill, after a change while the island is open (the chapter card's double). */
  setCoins(coins: number): void {
    this.coins.textContent = String(coins);
    this.coinPill.setAttribute('aria-label', `${coins} coins`);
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
    const s = ROSE_BED_ISLAND.stones[index];
    if (!s || !this.at) return null;
    const e = this.resolved?.tiles.get(`${s.i},${s.j}`)?.e ?? 0;
    const [fx, fy] = project(ISLAND_FRAME, s.i + 0.5, s.j + 0.5, e + STONE_TOP / 2);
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

  /** The chapter list: always shown in a tall side panel; elsewhere a sheet under the card. */
  private toggleList(open = this.root.dataset.list !== 'open'): void {
    this.root.dataset.list = open ? 'open' : 'closed';
    this.listButton.setAttribute('aria-expanded', String(open));
    this.list.hidden = !open && this.root.dataset.inline !== 'true';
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
    this.stopFlight();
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
    if (!on) this.stopFlight();
  }

  private showWords(): void {
    if (!this.view) return;
    this.sayTitle.textContent = this.view.words.title;
    this.sayLine.textContent = this.view.words.line;
    this.say.removeAttribute('aria-live');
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
    // A tap shows the stone's chapter in the title card for a moment.
    b.addEventListener('click', () => {
      this.clearNote();
      // The button's own label already says this: keep the status region quiet while it shows.
      this.say.setAttribute('aria-live', 'off');
      this.sayTitle.textContent = c.title;
      this.sayLine.textContent = this.stoneWords(c);
      this.noteTimer = setTimeout(() => { this.noteTimer = null; this.showWords(); }, STONE_NOTE_MS);
    });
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
    const card = this.card.getBoundingClientRect(), acts = this.actions.getBoundingClientRect(), top = this.root.getBoundingClientRect();
    const pad = 8;
    const area = split
      ? { x: pad, y: pad, w: Math.max(1, card.left - top.left - 2 * pad), h: h - 2 * pad }
      : { x: pad, y: card.bottom - top.top + pad, w: w - 2 * pad, h: Math.max(1, acts.top - card.bottom - 2 * pad) };
    const at = placeIsland(ISLAND_FRAME, area, { w, h });
    this.at = at;
    this.scene.place(at);
    this.placeStones();
    this.placeList(split && h >= LIST_INLINE_H);
  }

  /** The chapter list sits under the card, as wide as it, down to the buttons. */
  private placeList(inline: boolean): void {
    this.root.dataset.inline = String(inline);
    // Inline, the list has no sheet to close: forget a sheet left open before a resize.
    if (inline && this.root.dataset.list === 'open') this.toggleList(false);
    this.list.hidden = !inline && this.root.dataset.list !== 'open';
    const top = this.root.getBoundingClientRect(), card = this.card.getBoundingClientRect(), acts = this.actions.getBoundingClientRect();
    const y = card.bottom - top.top + 8;
    this.list.style.left = `${(card.left - top.left).toFixed(0)}px`;
    this.list.style.top = `${y.toFixed(0)}px`;
    this.list.style.width = `${card.width.toFixed(0)}px`;
    this.list.style.maxHeight = `${Math.max(80, acts.top - top.top - 10 - y).toFixed(0)}px`;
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
