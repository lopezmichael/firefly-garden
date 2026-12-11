import { coin, icon } from './icons.ts';
/**
 * The level-complete card (design canvas: "Level complete"): it takes the
 * place of the status card and the move buttons once a garden is solved. Paper,
 * the title, what was solved and how fast, the coin badge, Garden (to the island home), and Next
 * garden in seal red. Nothing moves on by itself: the player taps to continue.
 * Text is set with textContent; the only markup is the constant icons.
 */

export interface CompleteView {
  /** "Garden 23 is glowing!" (a bonus garden: "The garden is glowing!"). */
  readonly title: string;
  /** "Garden 6 of 10 in the Rose Bed. Solved in 0:48." */
  readonly sub: string;
  readonly coins: number;
  /** The no-hint leaf's share of `coins` (0 or absent: none). */
  readonly leaf?: number;
  /** Whether another garden follows (false on the last one: no Next). */
  readonly more: boolean;
  /** The Next button's words, when not "Next garden" ("Finish the chapter"). */
  readonly nextLabel?: string;
  /** Offer the garden doubler: an optional rewarded ad that pays this garden's coins once more. */
  readonly doubler?: boolean;
}

export interface CompleteHandlers {
  next(): void;
  map(): void;
  /** The doubler was tapped: play the rewarded ad. */
  double(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class CompleteCard {
  /** Fills the space the status card and moves keep; the panel sits at its foot. */
  readonly root = el('section', 'ff-complete');
  private readonly panel = el('div', 'ff-complete-panel');
  private readonly sub = el('p', 'ff-complete-sub');
  private readonly title = el('h2', 'ff-complete-title', 'The garden is glowing!');
  private readonly chip = el('div', 'ff-complete-chip');
  private readonly chipText = el('span');
  private readonly chipSr = el('span', 'ff-sr');
  private readonly chipLeaf = icon('leaf');
  /** The optional doubler, under the coins: an outlined pill, never the card's main button. */
  private readonly doubleButton = el('button', 'ff-complete-double');
  private coins = 0;
  private leaf = 0;
  private readonly mapButton = el('button', 'ff-complete-map');
  private readonly nextButton = el('button', 'ff-complete-next');
  private readonly note = el('p', 'ff-complete-note');
  private readonly nextText = document.createTextNode('Next garden');
  /** Until the card is ready it is inert (no taps, no focus); this ends the wait. */
  private readyTimer: ReturnType<typeof setTimeout> | null = null;
  /** Focus asked for while the card was still waiting: given once it is ready. */
  private focusWanted = false;

  constructor(handlers: CompleteHandlers) {
    this.root.hidden = true;
    this.root.setAttribute('aria-labelledby', 'ff-complete-title');
    const head = el('div', 'ff-complete-head');
    const words = el('div', 'ff-complete-words');
    const title = this.title;
    title.id = 'ff-complete-title';
    words.append(title, this.sub);
    this.chipText.setAttribute('aria-hidden', 'true');
    this.chipLeaf.classList.add('ff-complete-leaf');
    this.chip.append(coin(), this.chipText, this.chipLeaf, this.chipSr);
    const earn = el('div', 'ff-complete-earn');
    this.doubleButton.type = 'button';
    this.doubleButton.setAttribute('aria-label', 'Watch a video to double this garden’s coins');
    this.doubleButton.append(icon('video'), el('span', undefined, 'Double it'));
    this.doubleButton.addEventListener('click', () => handlers.double());
    earn.append(this.chip, this.doubleButton);
    head.append(words, earn);

    const buttons = el('div', 'ff-complete-buttons');
    const map = this.mapButton;
    map.type = 'button';
    map.setAttribute('aria-label', 'Garden');
    // The wide band's narrow panel shows the icon alone; elsewhere the words too.
    map.append(icon('map'), el('span', 'ff-complete-map-label', 'Garden'));
    map.addEventListener('click', () => handlers.map());
    this.nextButton.type = 'button';
    this.nextButton.append(this.nextText, icon('next'));
    this.nextButton.addEventListener('click', () => handlers.next());
    buttons.append(map, this.nextButton);

    this.panel.append(head, buttons, this.note);
    this.root.append(this.panel);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /**
   * Show the card: it rises in after `enterMs` (with the board's bloom) and takes taps and focus
   * from `readyMs` (once the fireflies lift off), so a tap where the moves were, or a second key
   * press, can't skip the garden mid-celebration.
   */
  show(view: CompleteView, enterMs = 0, readyMs = enterMs): void {
    this.root.style.setProperty('--ff-complete-delay', `${enterMs}ms`);
    this.clearWait();
    this.panel.inert = readyMs > 0;
    if (readyMs > 0) {
      this.readyTimer = setTimeout(() => {
        this.readyTimer = null;
        this.panel.inert = false;
        if (this.focusWanted) this.focus();
      }, readyMs);
    }
    this.title.textContent = view.title;
    this.sub.textContent = view.sub;
    this.setCoins(view.coins, view.leaf ?? 0, false);
    // A replay earns nothing: no chip, rather than a "+0".
    this.chip.hidden = view.coins <= 0;
    this.doubleButton.hidden = !view.doubler;
    this.doubling(false);
    this.nextButton.hidden = !view.more;
    this.nextText.textContent = view.nextLabel ?? 'Next garden';
    this.note.textContent = view.more ? '' : 'You lit every garden in this build.';
    this.note.hidden = view.more;
    this.root.dataset.more = String(view.more);
    this.root.hidden = false;
    // Replay the entrance (the coin chip rises) each time a garden is solved.
    this.root.classList.remove('ff-enter');
    void this.root.offsetWidth;
    this.root.classList.add('ff-enter');
  }

  private setCoins(coins: number, leaf: number, doubled: boolean): void {
    this.coins = coins;
    this.leaf = leaf;
    this.chipText.textContent = `+${coins}`;
    this.chipLeaf.style.display = leaf > 0 ? '' : 'none';
    const what = doubled ? 'coins earned, doubled' : 'coins earned';
    this.chipSr.textContent = leaf > 0 ? `${coins} ${what}, ${leaf} of them a leaf for no hints` : `${coins} ${what}`;
    this.chip.dataset.doubled = String(doubled);
  }

  /** Whether the doubler is on offer now (shown and not yet used). */
  get doublerOffered(): boolean {
    return this.isOpen && !this.doubleButton.hidden;
  }

  /** Whether keyboard focus sat on the card when the doubler's ad began (it comes back after). */
  private focusWasHere = false;

  /** The doubler's ad is playing: everything on the card waits, so nothing moves on under it. */
  doubling(on: boolean): void {
    // Asked before anything is disabled: a disabled button drops focus to the page.
    if (on) this.focusWasHere = this.root.contains(document.activeElement);
    this.doubleButton.disabled = on;
    this.mapButton.disabled = on;
    this.nextButton.disabled = on;
  }

  /** The ad came back unfinished: the offer stays, and a keyboard player is back on it. */
  doubleCancelled(): void {
    this.doubling(false);
    if (this.focusWasHere) this.doubleButton.focus({ preventScroll: true });
  }

  /** The doubler paid: the chip shows the doubled coins and the offer goes. Focus moves to Next. */
  doubled(): void {
    this.setCoins(this.coins * 2, this.leaf * 2, true);
    this.doubleButton.hidden = true;
    this.doubling(false);
    if (this.focusWasHere) this.focus();
  }

  hide(): void {
    this.root.hidden = true;
    this.clearWait();
    this.panel.inert = false;
  }

  private clearWait(): void {
    if (this.readyTimer !== null) clearTimeout(this.readyTimer);
    this.readyTimer = null;
    this.focusWanted = false;
  }

  /** The +coins chip's centre (viewport pixels), or null while it isn't laid out. */
  chipCenter(): { x: number; y: number } | null {
    const r = this.chip.getBoundingClientRect();
    return r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }

  /** Focus Next, or Garden on the last garden. */
  focus(): void {
    if (this.panel.inert) {
      this.focusWanted = true;
      return;
    }
    this.focusWanted = false;
    (this.nextButton.hidden ? this.mapButton : this.nextButton).focus({ preventScroll: true });
  }
}
