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
import { coin, icon } from './icons.ts';

/**
 * The island home (docs/plans/2026-12-11-island-home.md, slice 1): shown on every launch, over
 * everything. The Rose Bed's island lives behind (`view/island/scene.ts`); over it the title card
 * (the island's name, Pip's words, how many gardens glow), settings, the coins, the chapter stones
 * as buttons, Continue and the journal. Text is set with textContent; the only markup is icons.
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
}

export interface IslandHandlers {
  go(): void;
  journal(): void;
  settings(): void;
}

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
    this.card.append(this.title, this.say, this.count);

    this.coinPill.append(coin(), this.coins);
    this.go.type = 'button';
    this.go.append(this.goLabel, this.goSub);
    this.go.addEventListener('click', () => this.handlers.go());
    const journal = this.iconButton('ff-home-icon', 'book', 'Garden journal', () => this.handlers.journal());
    const settings = this.iconButton('ff-home-icon ff-island-gear', 'settings', 'Settings', () => this.handlers.settings());
    this.actions.append(this.go, journal);
    this.stones.setAttribute('aria-label', 'Chapters');
    this.root.append(this.stage, this.stones, settings, this.coinPill, this.card, this.actions);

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
    this.go.focus({ preventScroll: true });
  }

  hide(): void {
    this.root.hidden = true;
    this.clearNote();
    delete this.root.dataset.scene;
    // The canvases go with it: the board needs the memory more.
    this.scene?.destroy();
    this.scene = null;
  }

  setMotion(on: boolean): void {
    this.root.dataset.motion = on ? 'full' : 'reduced';
    this.scene?.setMotion(on);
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
  }

  private placeStones(): void {
    const at = this.at;
    if (!at) return;
    [...this.stones.children].forEach((li, i) => {
      const s = ROSE_BED_ISLAND.stones[i];
      if (!s || !(li instanceof HTMLElement)) return;
      // The button covers the stone: centred half way up it.
      const e = this.resolved?.tiles.get(`${s.i},${s.j}`)?.e ?? 0;
      const [fx, fy] = project(ISLAND_FRAME, s.i + 0.5, s.j + 0.5, e + STONE_TOP / 2);
      const p = toScreen(at, fx, fy);
      li.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      li.style.setProperty('--ff-stone-k', at.k.toFixed(3));
    });
  }
}
