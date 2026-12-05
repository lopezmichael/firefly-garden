import { drawScenery } from '../view/art/scenery.ts';
import { hillsFor, MAP_FIELD, mapFieldHeight, mapLayout, segmentPoints } from '../view/layout.ts';
import type { MapSegment, Point } from '../view/layout.ts';
import type { Palette } from '../view/theme.ts';
import { FIREFLY_SVG } from './flight.ts';
import { coin, icon, moon } from './icons.ts';

/**
 * The garden map (design canvas: "Garden map"): the area card with its progress,
 * the chapters as stops along a dotted ink path (glowing with a bush and roses,
 * current half-lit with a dashed gold ring and a hovering firefly, dark and
 * locked), the next area as a faded stop, Continue in seal red, and hills behind.
 * Fireflies circle every finished chapter; when a chapter is newly finished, one
 * firefly flies the path to the next stop, which lands with a gold ring. Under
 * reduced motion neither moves: the new stop simply appears lit. Text is set
 * with textContent; the drawing is built with DOM calls from computed numbers.
 */

export interface BedView {
  readonly title: string;
  readonly solved: number;
  readonly total: number;
  readonly state: 'done' | 'now' | 'dark';
  /** A garden left unfinished in this chapter is parked, waiting to be resumed. */
  readonly waiting: boolean;
}

export interface MapView {
  readonly area: string;
  readonly solved: number;
  readonly total: number;
  readonly beds: readonly BedView[];
  readonly coins: number;
  readonly continueLabel: string;
  readonly continueSub: string;
  readonly finished: boolean;
  /** Index of a newly finished chapter whose unlock flight plays now, or null. */
  readonly flyFrom: number | null;
  readonly motion: boolean;
}

export interface MapHandlers {
  continue(): void;
  settings(): void;
  journal(): void;
  /** Back to the home screen. */
  home(): void;
  /** A chapter's stop (opened or finished): its page in the journal. */
  chapter(index: number): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Unlock flight timing: the firefly travels, then the stop it lands on rings gold. */
const FLIGHT = { delay: 500, travel: 2600, land: 900 } as const;
/** The same flight when the player asked for it (Start chapter N): no wait, a quicker trip. */
const FLIGHT_ASKED = { delay: 150, travel: 1500, land: 900 } as const;
/** The moves between the board and the map at a chapter's end (the board shrinking in, the zoom out). */
export const MOVE_MS = 900;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** An SVG element with numeric or constant attributes (never game or player text). */
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, className?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (className) e.setAttribute('class', className);
  return e;
}

const f = (n: number) => n.toFixed(1);
const pathOf = (segs: readonly MapSegment[]) =>
  segs.map((s, i) => `${i === 0 ? `M${f(s.from.x)} ${f(s.from.y)} ` : ''}C${f(s.c1.x)} ${f(s.c1.y)} ${f(s.c2.x)} ${f(s.c2.y)} ${f(s.to.x)} ${f(s.to.y)}`).join(' ');

/** A small firefly seen from above, facing up its path (for the orbits). */
function orbitFly(): SVGGElement {
  const g = svg('g');
  g.append(
    svg('circle', { r: 7 }, 'ff-mfly-glow'),
    svg('path', { d: 'M-1 -2 C-4 -6 -7 -4 -5.5 -2 Z M1 -2 C4 -6 7 -4 5.5 -2 Z' }, 'ff-mfly-wing'),
    svg('circle', { r: 2.6 }, 'ff-mfly-tail'),
    svg('circle', { cy: -3.4, r: 1.3 }, 'ff-mfly-head'),
  );
  return g;
}

/**
 * A finished chapter's keepsake (rewards plan): its seal, the chapter card's red ink stamp, small
 * at the stop's lower left, clear of its label.
 */
function seal(p: Point): SVGGElement {
  const g = svg('g', { transform: `translate(${f(p.x - 26)} ${f(p.y + 24)}) rotate(-8) scale(0.3) translate(-38 -38)` }, 'ff-mseal');
  g.append(
    svg('circle', { cx: 38, cy: 38, r: 33 }, 'ff-seal-disc'),
    svg('circle', { cx: 38, cy: 38, r: 27 }, 'ff-seal-rim'),
    svg('path', { d: 'M38 38 m-3 0 a4.5 4.5 0 1 1 7.5 3.6 a9 9 0 1 1 -13.8 -7.8 a13.8 13.8 0 1 1 20.4 13.2' }, 'ff-seal-rose'),
  );
  return g;
}

/** The little bush on a stop, with `roses` roses. */
function bushlet(roses: number): SVGGElement {
  const g = svg('g');
  g.append(
    svg('circle', { cx: -8, cy: 4, r: 7 }, 'ff-mbush-lo'), svg('circle', { cx: 8, cy: 4, r: 7 }, 'ff-mbush-lo'),
    svg('circle', { cx: 0, cy: -2, r: 8 }, 'ff-mbush'),
    svg('path', { d: 'M-13 10 C-11 -4 -1 -12 9 -9 C14 -6 15 3 13 10' }, 'ff-mbush-line'),
  );
  for (const [x, y] of [[-8, -4], [5, -8], [9, 2]].slice(0, roses)) g.append(svg('circle', { cx: x!, cy: y!, r: 3.2 }, 'ff-mrose'));
  return g;
}

export class MapScreen {
  readonly root = el('section', 'ff-map');
  private readonly scene = el('canvas', 'ff-map-scene');
  private readonly coins = el('span');
  private readonly areaName = el('h2', 'ff-map-area');
  private readonly areaCount = el('span', 'ff-map-count');
  private readonly areaFill = el('div', 'ff-map-fill');
  private readonly note = el('p', 'ff-map-note', 'Each garden you light brings more roses back.');
  private readonly field = el('div', 'ff-map-field');
  private readonly drawing = svg('svg', {}, 'ff-map-drawing');
  private readonly beds = el('ol', 'ff-map-beds');
  private readonly teaser = el('div', 'ff-map-teaser');
  private readonly continueButton = el('button', 'ff-map-continue');
  private readonly continueSub = el('span', 'ff-map-continue-sub');
  private readonly continueLabel = el('span');
  private readonly gear = el('button', 'ff-gear');
  private view: MapView | null = null;
  private frame = 0;
  private flight: Animation | null = null;
  private flightTimer: ReturnType<typeof setTimeout> | null = null;
  /** The unlock flight has started for this open: a redraw (a resize) must never replay it. */
  private flown = false;
  /** The map has been scrolled to the chapter in play for this open. */
  private scrolled = false;
  /** The last layout's stops and path segments (field pixels), for flights and the moves in and out. */
  private stops: readonly Point[] = [];
  private segments: readonly MapSegment[] = [];
  /** Callbacks waiting for the next draw (the move into the map needs the stops' positions). */
  private drawWaiters: (() => void)[] = [];
  /** A running zoom into a stop (the move out to a new chapter); cancelled on hide. */
  private zoom: Animation | null = null;
  /** Called once the on-demand flight is over: landed, or stopped (closed, motion turned off). */
  private landed: (() => void) | null = null;

  constructor(private readonly handlers: MapHandlers, private readonly palette: Palette) {
    this.root.setAttribute('aria-labelledby', 'ff-map-title');
    this.root.hidden = true;
    const sky = el('div', 'ff-map-sky');
    sky.setAttribute('aria-hidden', 'true');
    sky.append(this.scene, moon());

    const top = el('header', 'ff-map-top');
    const title = el('h1', 'ff-map-title', 'Firefly Garden');
    title.id = 'ff-map-title';
    const coinBox = el('div', 'ff-coins');
    coinBox.append(coin(), this.coins);
    const gear = this.gear;
    gear.type = 'button';
    gear.setAttribute('aria-label', 'Settings');
    gear.append(icon('settings'));
    gear.addEventListener('click', () => handlers.settings());
    const book = el('button', 'ff-gear ff-map-book');
    book.type = 'button';
    book.setAttribute('aria-label', 'Garden journal');
    book.append(icon('book'));
    book.addEventListener('click', () => handlers.journal());
    const home = el('button', 'ff-gear ff-map-home');
    home.type = 'button';
    home.setAttribute('aria-label', 'Home');
    home.append(icon('home'));
    home.addEventListener('click', () => handlers.home());
    const left = el('div', 'ff-map-top-left');
    left.append(home, title);
    const right = el('div', 'ff-map-top-right');
    right.append(book, coinBox, gear);
    top.append(left, right);

    const card = el('div', 'ff-map-card');
    const head = el('div', 'ff-map-card-head');
    head.append(this.areaName, this.areaCount);
    const bar = el('div', 'ff-map-bar');
    bar.append(this.areaFill);
    card.append(head, bar, this.note);

    this.drawing.setAttribute('aria-hidden', 'true');
    this.beds.setAttribute('aria-label', 'Chapters');
    this.teaser.append(el('strong', undefined, 'The Orchard'), el('span', undefined, 'More gardens soon'));
    this.field.append(this.drawing, this.beds, this.teaser);

    this.continueButton.type = 'button';
    this.continueButton.append(this.continueLabel, this.continueSub);
    this.continueButton.addEventListener('click', () => handlers.continue());

    this.root.append(sky, top, card, this.field, this.continueButton);
    const watch = new ResizeObserver(() => this.queue());
    watch.observe(this.root);
    watch.observe(this.field);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Continue leads somewhere (not once every garden glows). */
  get canContinue(): boolean {
    return !this.continueButton.disabled;
  }

  show(view: MapView): void {
    this.view = view;
    this.coins.textContent = String(view.coins);
    this.areaName.textContent = `The ${view.area}`;
    this.areaCount.textContent = `${view.solved} of ${view.total}`;
    this.areaFill.style.width = `${view.total === 0 ? 0 : Math.round((view.solved / view.total) * 100)}%`;
    this.beds.replaceChildren(...view.beds.map((b, i) => {
      const li = el('li', 'ff-map-bed');
      li.dataset.state = b.state;
      const what = b.state === 'done' ? `${b.solved} of ${b.total} glowing`
        : b.waiting ? `${b.solved} of ${b.total} · a garden is waiting`
          : b.state === 'now' ? `${b.solved} of ${b.total} · you are here` : 'Still dark';
      li.dataset.waiting = String(b.waiting);
      const words = [el('strong', undefined, b.title), el('span', undefined, what)];
      if (b.state === 'dark') {
        li.append(...words);
        return li;
      }
      // An opened chapter's label is a button: its page in the journal, where its gardens replay.
      const go = el('button', 'ff-map-bed-go');
      go.type = 'button';
      go.setAttribute('aria-label', `${b.title}, ${what}. Open its journal page`);
      go.append(...words);
      go.addEventListener('click', () => this.handlers.chapter(i));
      li.append(go);
      return li;
    }));
    this.continueLabel.textContent = view.continueLabel;
    this.continueSub.textContent = view.continueSub;
    this.continueButton.disabled = view.finished;
    this.root.hidden = false;
    this.root.dataset.motion = view.motion ? 'full' : 'reduced';
    this.continueButton.focus({ preventScroll: true });
    this.stopFlight();
    this.flown = false;
    this.scrolled = false;
    this.field.style.setProperty('--ff-map-field', `${mapFieldHeight(view.beds.length + 1)}px`);
    this.queue();
  }

  /** The motion setting changed while the map is open: orbits follow it, and a flight stops at once. */
  setMotion(on: boolean): void {
    this.root.dataset.motion = on ? 'full' : 'reduced';
    if (!on) this.stopFlight();
  }

  hide(): void {
    this.root.hidden = true;
    this.stopFlight();
    this.zoom?.cancel();
    this.zoom = null;
    for (const w of this.drawWaiters.splice(0)) w();
  }

  /** The coin pill, after a change while the map is open (the chapter card's double). */
  setCoins(coins: number): void {
    this.coins.textContent = String(coins);
  }

  /**
   * Focus the map's Continue button (after the chapter card closes on the build's last chapter),
   * or Settings when Continue is disabled because every garden is glowing.
   */
  focusContinue(): void {
    (this.continueButton.disabled ? this.gear : this.continueButton).focus({ preventScroll: true });
  }

  /** Resolves once the map has been laid out and drawn for this open (or is closed). */
  whenDrawn(): Promise<void> {
    if (this.root.hidden) return Promise.resolve();
    return new Promise((resolve) => {
      this.drawWaiters.push(resolve);
      this.queue();
    });
  }

  /** A chapter stop's centre in viewport pixels, or null before the map has been drawn. */
  stopCenter(index: number): Point | null {
    const p = this.stops[index];
    if (!p) return null;
    const r = this.field.getBoundingClientRect();
    return { x: r.left + p.x, y: r.top + p.y };
  }

  /**
   * The unlock flight on demand (the chapter card's Start button): one firefly flies from stop
   * `from` to the next, which rings gold. Resolves as it lands; at once without motion or a path.
   */
  playFlight(from: number): Promise<void> {
    const seg = this.segments[from];
    if (!seg || this.root.dataset.motion !== 'full' || this.root.hidden) return Promise.resolve();
    this.flown = true;
    return new Promise((resolve) => this.fly(seg, resolve, FLIGHT_ASKED));
  }

  /**
   * The move out to a new chapter: the map zooms into stop `index` and fades, as its first
   * garden opens. Resolves when done; at once without motion.
   */
  zoomInto(index: number): Promise<void> {
    const p = this.stops[index];
    if (!p || this.root.dataset.motion !== 'full' || this.root.hidden) return Promise.resolve();
    const root = this.root.getBoundingClientRect(), field = this.field.getBoundingClientRect();
    const ox = field.left - root.left + p.x, oy = field.top - root.top + p.y;
    this.root.style.transformOrigin = `${ox.toFixed(0)}px ${oy.toFixed(0)}px`;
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

  private queue(): void {
    if (this.frame || this.root.hidden) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  /** Lay out and draw the path, stops, labels and scenery for the current size. */
  private draw(): void {
    const view = this.view;
    if (!view || this.root.hidden) return;
    const w = this.field.clientWidth, h = this.field.clientHeight;
    if (w < 1 || h < 1) return;
    const layout = mapLayout(view.beds.length + 1, w, MAP_FIELD.top, Math.max(MAP_FIELD.top * 2, h - MAP_FIELD.bottom));
    this.stops = layout.stops;
    this.segments = layout.segments;
    this.drawing.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.drawing.setAttribute('width', String(w));
    this.drawing.setAttribute('height', String(h));
    const parts: SVGElement[] = [svg('path', { d: pathOf(layout.segments) }, 'ff-map-path')];
    view.beds.forEach((b, i) => {
      const p = layout.stops[i]!;
      const g = svg('g', { transform: `translate(${p.x} ${p.y})` }, `ff-mstop ff-mstop-${b.state}`);
      if (b.state === 'done') g.append(svg('circle', { r: 40 }, 'ff-mstop-glow'));
      g.append(svg('circle', { r: 31 }, 'ff-mstop-ring'), svg('circle', { r: 25 }, 'ff-mstop-inner'));
      if (b.state === 'now') g.append(svg('path', { d: 'M-25 2 a25 25 0 0 0 50 0 Z' }, 'ff-mstop-half'));
      if (b.state === 'dark') {
        const lock = icon('locked');
        for (const [k, v] of [['x', -9], ['y', -11], ['width', 18], ['height', 18]] as const) lock.setAttribute(k, String(v));
        lock.setAttribute('class', 'ff-icon ff-mstop-lock');
        g.append(lock);
      } else {
        g.append(bushlet(b.state === 'done' ? 3 : 1));
        // The stop itself opens the chapter's journal page too (its label is the accessible button).
        g.classList.add('ff-mstop-go');
        g.addEventListener('click', () => this.handlers.chapter(i));
      }
      if (b.state === 'now') g.append(svg('circle', { r: 38 }, 'ff-mstop-dash'));
      parts.push(g);
      if (b.state === 'done') parts.push(...this.orbits(p), seal(p));
      if (b.state === 'now') parts.push(this.hover(p));
    });
    const t = layout.stops[view.beds.length]!;
    parts.push(svg('circle', { cx: t.x, cy: t.y, r: 20 }, 'ff-mstop-teaser'));
    this.drawing.replaceChildren(...parts);
    // Labels on the open side of each stop.
    [...this.beds.children].forEach((li, i) => {
      if (li instanceof HTMLElement) this.placeLabel(li, layout.stops[i]!, layout.labelRight[i]!, w);
    });
    this.placeLabel(this.teaser, t, layout.labelRight[view.beds.length]!, w);
    this.drawScene();
    if (view.flyFrom !== null && view.motion && !this.flown) {
      const seg = layout.segments[view.flyFrom];
      if (seg) {
        this.flown = true;
        this.fly(seg);
      }
    }
    if (!this.scrolled) this.scrollToFocus(view, layout.stops);
    for (const wait of this.drawWaiters.splice(0)) wait();
  }

  /**
   * Once per open, before anything reads a stop's position: scroll the map (it grows past a short
   * screen once an area has many chapters) so the chapter in play is in the middle, with its flight
   * in view. A jump, never a smooth scroll, so it needs no reduced-motion path.
   */
  private scrollToFocus(view: MapView, stops: readonly Point[]): void {
    this.scrolled = true;
    const now = view.beds.findIndex((b) => b.state === 'now');
    const index = now >= 0 ? now : view.flyFrom !== null ? view.flyFrom + 1 : view.beds.length - 1;
    const p = stops[index];
    if (!p) return;
    const fieldTop = this.field.getBoundingClientRect().top - this.root.getBoundingClientRect().top + this.root.scrollTop;
    this.root.scrollTop = Math.max(0, Math.round(fieldTop + p.y - this.root.clientHeight / 2));
  }

  private placeLabel(node: HTMLElement, p: Point, right: boolean, w: number): void {
    node.style.top = `${Math.round(p.y - 24)}px`;
    node.style.left = right ? `${Math.round(p.x + 44)}px` : '';
    node.style.right = right ? '' : `${Math.round(w - p.x + 44)}px`;
  }

  /** Two rings of fireflies circling a finished stop, heads along their path, at different speeds. */
  private orbits(p: Point): SVGGElement[] {
    return [[46, 0, 200, 'ff-morbit'], [40, 110, 290, 'ff-morbit ff-morbit-2']].map(([r, a1, a2, cls]) => {
      const ring = svg('g', {}, cls as string);
      ring.style.transformOrigin = `${p.x}px ${p.y}px`;
      for (const a of [a1 as number, a2 as number]) {
        const fly = orbitFly();
        // On the circle at angle a, turned to face along it (clockwise).
        const rad = (a * Math.PI) / 180;
        fly.setAttribute('transform', `translate(${f(p.x + Math.cos(rad) * (r as number))} ${f(p.y + Math.sin(rad) * (r as number))}) rotate(${a + 180})`);
        ring.append(fly);
      }
      return ring;
    });
  }

  /** The current stop's firefly, hovering above it. */
  private hover(p: Point): SVGGElement {
    const g = svg('g', { transform: `translate(${p.x - 14} ${p.y - 68})` });
    const bob = svg('g', {}, 'ff-mhover');
    bob.append(
      svg('circle', { cx: 14, cy: 18, r: 16 }, 'ff-mfly-glow'),
      svg('path', { d: 'M12 13 C7 7 3 10 5 13.5 C7 16 10 15.5 12 14.5 Z M16 13 C21 7 25 10 23 13.5 C21 16 18 15.5 16 14.5 Z' }, 'ff-mfly-wing'),
      svg('circle', { cx: 14, cy: 19, r: 4.6 }, 'ff-mfly-tail'),
      svg('circle', { cx: 14, cy: 12.6, r: 2.3 }, 'ff-mfly-head'),
    );
    g.append(bob);
    return g;
  }

  /** The unlock flight: one firefly along the path to the next stop, which rings gold as it lands. */
  private fly(seg: MapSegment, landed?: () => void, timing: typeof FLIGHT | typeof FLIGHT_ASKED = FLIGHT): void {
    this.landed = landed ?? null;
    const sprite = el('div', 'ff-flier ff-map-flier');
    sprite.setAttribute('aria-hidden', 'true');
    // Constant markup (firefly C), never game or player data.
    sprite.innerHTML = FIREFLY_SVG;
    this.field.append(sprite);
    const pts = segmentPoints(seg);
    const last = pts.length - 1;
    const frames = pts.map((p, i) => ({
      transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`,
      opacity: i === 0 ? 0 : i === last ? 0.9 : 1,
    }));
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
        const ring = svg('circle', { cx: seg.to.x, cy: seg.to.y, r: 38 }, 'ff-mstop-land');
        this.drawing.append(ring);
        setTimeout(() => ring.remove(), timing.land + 100);
        // Let the gold ring land before moving on.
        if (this.landed) setTimeout(() => this.land(), timing.land * 0.6);
      };
    }, timing.delay);
  }

  private stopFlight(): void {
    if (this.flightTimer) clearTimeout(this.flightTimer);
    this.flightTimer = null;
    this.flight?.cancel();
    this.flight = null;
    this.field.querySelectorAll('.ff-map-flier').forEach((n) => n.remove());
    this.land();
  }

  private land(): void {
    const done = this.landed;
    this.landed = null;
    done?.();
  }

  /** Night, grain and hills behind the map, rising behind Continue. */
  private drawScene(): void {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    const res = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * res), ch = Math.round(h * res);
    if (this.scene.width !== cw) this.scene.width = cw;
    if (this.scene.height !== ch) this.scene.height = ch;
    const ctx = this.scene.getContext('2d');
    if (!ctx) return;
    const o = this.root.getBoundingClientRect(), r = this.continueButton.getBoundingClientRect();
    const card = { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top };
    ctx.setTransform(res, 0, 0, res, 0, 0);
    drawScenery(ctx, this.palette.css, w, h, { ...hillsFor('tall', w, h, card), motes: [] });
  }
}
