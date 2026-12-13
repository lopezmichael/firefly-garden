import type { Band } from '../state/island/catalog.ts';
import { draws } from '../state/island/planted.ts';
import type { Island, Look, SpotDef } from '../state/island/types.ts';
import { paint, readColors } from '../view/island/bake.ts';
import type { Colors } from '../view/island/bake.ts';
import { drawIsland } from '../view/island/island.ts';
import { pieceBox, pieceIsland } from '../view/island/thumb.ts';
import { coin } from './icons.ts';
import { Sheet } from './sheets.ts';

/**
 * The plant sheet (island home plan, slice 4; the *Planting 2* board): a spot's looks as cards,
 * one price for all of them, the balance and what is left after, "Plant for N" and "Not now".
 * A planted spot opens it again to swap its look for free. It only asks: the wallet and the
 * planting are the caller's. Text is set with textContent.
 */

export interface PlantOffer {
  readonly island: Island;
  readonly spot: SpotDef;
  /** The catalog's name for the spot ("Front bed"). */
  readonly name: string;
  readonly band: Band;
  readonly price: number;
  readonly coins: number;
  /** The look planted now: the sheet swaps for free. null: a new planting, for `price`. */
  readonly planted: string | null;
}

/** The look cards' drawing, in CSS pixels. */
const THUMB = { w: 92, h: 60 } as const;
/** The spot's band and what it means, on a line under the spot's name (world-economy.md, the bands). */
const BANDS: Record<Band, string> = { restore: 'Restore: mends the island', grow: 'Grow: makes it yours', wonder: 'Wonder: something to save for' };
const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'] as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** "⦿ 55": a coin and a number, as the board writes prices. */
function price(n: number): HTMLSpanElement {
  const s = el('span', 'ff-plant-price');
  s.append(coin(), el('span', undefined, String(n)));
  return s;
}

/** Draws a look into `canvas`, `w` × `h` CSS pixels at `dpr`, the piece centred and as large as fits. */
function bakePiece(canvas: HTMLCanvasElement, island: Island, spot: SpotDef, look: Look, w: number, h: number, dpr: number, colors: Colors): void {
  const r = pieceIsland(island, spot, look);
  const box = pieceBox(r);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  const k = Math.min(w / box.w, h / box.h) * dpr;
  g.setTransform(k, 0, 0, k, (canvas.width - box.w * k) / 2 - box.x * k, (canvas.height - box.h * k) / 2 - box.y * k);
  paint(g, drawIsland(r, { plinth: false }), colors);
}

export class PlantSheet extends Sheet {
  private readonly title = el('h2', 'ff-sheet-title');
  private readonly band = el('p', 'ff-plant-band');
  private readonly sub = el('p', 'ff-sheet-sub');
  private readonly looks = el('div', 'ff-plant-looks');
  private readonly have = el('p', 'ff-plant-have');
  private readonly after = el('p', 'ff-plant-after');
  private readonly money = el('div', 'ff-plant-money');
  private readonly plant = el('button', 'ff-plant-go');
  private readonly decline = el('button', 'ff-sheet-link', 'Not now');
  private offer: PlantOffer | null = null;
  private chosen = '';
  private choice: ((look: string | null) => void) | null = null;
  private colors: Colors | null = null;

  constructor() {
    super('ff-plant-title');
    this.panel.classList.add('ff-plant');
    this.title.id = 'ff-plant-title';
    const head = el('div', 'ff-plant-head');
    head.append(this.title, this.band);
    this.looks.setAttribute('role', 'radiogroup');
    this.looks.setAttribute('aria-labelledby', this.title.id);
    this.looks.addEventListener('keydown', (e) => this.arrow(e));
    this.money.append(this.have, this.after);
    this.plant.type = 'button';
    this.plant.addEventListener('click', () => this.pick(this.chosen));
    this.decline.type = 'button';
    this.decline.addEventListener('click', () => this.pick(null));
    this.compose([head, this.sub, this.looks, this.money], [this.plant, this.decline]);
    this.onClose = () => this.settle();
  }

  /** Resolves with the look to plant (or swap to), or null for not now. Nothing is spent here. */
  ask(offer: PlantOffer): Promise<string | null> {
    this.settle();
    this.offer = offer;
    const looks = offer.spot.looks.filter(draws);
    this.chosen = offer.planted ?? looks[0]?.id ?? '';
    this.title.textContent = offer.name;
    this.band.textContent = BANDS[offer.band];
    const n = COUNTS[looks.length] ?? String(looks.length);
    this.sub.textContent = offer.planted !== null
      ? 'Planted. Changing to another look is free.'
      : looks.length === 1 ? 'One planting fits this spot.'
        : `${n} plantings fit this spot. They cost the same, so pick the one you like.`;
    this.colors ??= readColors();
    const colors = this.colors;
    this.looks.replaceChildren(...looks.map((look) => {
      const b = el('button', 'ff-plant-look');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.look = look.id;
      const thumb = el('canvas', 'ff-plant-thumb');
      thumb.setAttribute('aria-hidden', 'true');
      bakePiece(thumb, offer.island, offer.spot, look, THUMB.w, THUMB.h, Math.min(2, devicePixelRatio || 1), colors);
      const tick = el('span', 'ff-plant-tick');
      tick.setAttribute('aria-hidden', 'true');
      b.append(thumb, el('span', 'ff-plant-look-name', look.name), tick);
      b.addEventListener('click', () => this.select(look.id));
      return b;
    }));
    this.money.hidden = offer.planted !== null;
    this.select(this.chosen);
    const first = this.looks.querySelector<HTMLElement>('[aria-checked="true"]');
    this.show(offer.planted === null && !this.plant.disabled ? this.plant : first ?? this.decline);
    return new Promise((resolve) => {
      this.choice = resolve;
    });
  }

  /** Picks a card: its tick, and the button's words (a swap to the planted look keeps it). */
  private select(id: string): void {
    const offer = this.offer;
    if (!offer) return;
    this.chosen = id;
    for (const b of this.looks.querySelectorAll<HTMLElement>('.ff-plant-look')) {
      const on = b.dataset.look === id;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    if (offer.planted !== null) {
      const same = id === offer.planted;
      this.plant.textContent = same ? 'Keep this look' : 'Change it, free';
      this.plant.disabled = false;
      return;
    }
    const short = offer.price > offer.coins;
    this.have.replaceChildren(document.createTextNode('You have '), price(offer.coins));
    this.after.textContent = short ? `${offer.price - offer.coins} more to go` : `${offer.coins - offer.price} left after`;
    this.plant.replaceChildren(document.createTextNode('Plant for '), price(offer.price));
    this.plant.disabled = short;
  }

  /** Arrow keys move the choice along the cards, as a radio group does. */
  private arrow(e: KeyboardEvent): void {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const cards = [...this.looks.querySelectorAll<HTMLElement>('.ff-plant-look')];
    const at = cards.findIndex((b) => b.dataset.look === this.chosen);
    const next = cards[(at + step + cards.length) % cards.length];
    if (!next?.dataset.look) return;
    this.select(next.dataset.look);
    next.focus({ preventScroll: true });
  }

  private pick(look: string | null): void {
    const resolve = this.choice;
    this.choice = null;
    this.close();
    resolve?.(look);
  }

  private settle(): void {
    const resolve = this.choice;
    this.choice = null;
    resolve?.(null);
  }
}
