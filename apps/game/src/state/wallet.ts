import { PLAYER_CONFIG, solvePay } from '@firefly/core';
import type { CoinWhy, Economy } from '@firefly/core';

/**
 * Coins and the saved-hint bank. Coins plant the island; they never buy hints (each
 * garden's free hints are counted by its play, then hints come from the bank or a rewarded
 * ad). Every number comes from the shipped economy
 * (`PLAYER_CONFIG.economy`); nothing is restated here. Every balance change
 * goes through `change`, which tells the listener (the analytics `coins`
 * event) so no change can go unlogged.
 */

export type CoinReason = CoinWhy;

export interface WalletListener {
  coins?(delta: number, balance: number, why: CoinReason): void;
}

/** Upper bound on banked hints, so a corrupt save can never grant unlimited hints. */
export const MAX_BANKED_HINTS = 99;
/** Coin balance cap: far above anything earnable, far below anything that breaks the UI. */
export const MAX_COINS = 1_000_000;

export class Wallet {
  readonly economy: Economy;
  private coinsValue: number;
  private bankValue: number;
  private readonly listener: WalletListener;

  constructor(state: { coins: number; bank: number } | null, listener: WalletListener = {}, economy: Economy = PLAYER_CONFIG.economy) {
    this.economy = economy;
    this.listener = listener;
    this.coinsValue = 0;
    this.bankValue = state ? state.bank : 0;
    if (state) this.coinsValue = state.coins;
    else this.change(economy.startingCoins, 'start');
  }

  get coins(): number {
    return this.coinsValue;
  }

  get bank(): number {
    return this.bankValue;
  }

  /** Uses one hint saved from an earlier rewarded ad. False when there is none (nothing changes). */
  takeBanked(): boolean {
    if (this.bankValue === 0) return false;
    this.bankValue--;
    return true;
  }

  /**
   * A rewarded ad finished: one hint is used now, the rest are banked. Call
   * only after `Platform.showRewarded()` resolved true (rules.md).
   */
  creditAd(): void {
    this.bankValue = Math.min(MAX_BANKED_HINTS, this.bankValue + this.economy.hintsPerAd - 1);
  }

  /**
   * A garden solved: its pay by tier, and the no-hint leaf when this is its first solve without a
   * hint. Returns what each paid, for the complete card.
   */
  creditSolve(tier: number | undefined, leaf: boolean): { pay: number; leaf: number } {
    const pay = solvePay(this.economy, tier);
    const bonus = leaf ? this.economy.leaf ?? 0 : 0;
    this.change(pay, 'solve');
    if (bonus > 0) this.change(bonus, 'leaf');
    return { pay, leaf: bonus };
  }

  /**
   * A replay solved (return-coins plan, 2): `pay` is what today's allowance gives (0 once used up),
   * plus the leaf if this replay earned it.
   */
  creditReplay(pay: number, leaf: boolean): { pay: number; leaf: number } {
    const bonus = leaf ? this.economy.leaf ?? 0 : 0;
    if (pay > 0) this.change(pay, 'replay');
    if (bonus > 0) this.change(bonus, 'leaf');
    return { pay: Math.max(0, pay), leaf: bonus };
  }

  /** A chapter finished with every garden's leaf: the clean-chapter bonus. Returns it (0 if none). */
  creditClean(): number {
    const bonus = this.economy.cleanChapter ?? 0;
    if (bonus > 0) this.change(bonus, 'clean');
    return bonus;
  }

  /** The chapter card's rewarded double (an ad that finished): the chapter bonus once more. */
  creditDoubler(): void {
    const bonus = this.economy.chapterBonus ?? 0;
    if (bonus > 0) this.change(bonus, 'doubler');
  }

  /**
   * The complete card's garden doubler (a rewarded ad that finished): this garden's coins once
   * more, its leaf included. `coins` is what the solve paid; at most one garden's top pay.
   */
  creditGardenDoubler(coins: number): number {
    const top = Math.max(this.economy.coinsPerSolve, ...Object.values(this.economy.payByTier ?? {}).filter((n): n is number => n !== undefined)) + (this.economy.leaf ?? 0);
    const paid = Math.max(0, Math.min(Math.floor(coins), top));
    if (paid > 0) this.change(paid, 'garden-doubler');
    return paid;
  }

  /** The welcome-back gift: the first sitting of a new day (none if the economy has none). */
  creditWelcome(): number {
    const gift = this.economy.welcome ?? 0;
    if (gift > 0) this.change(gift, 'welcome');
    return gift;
  }

  /** The day's garden, solved for the first time that day: `economy.daily`, flat. Returns it. */
  creditDaily(): number {
    const pay = this.economy.daily ?? 0;
    if (pay > 0) this.change(pay, 'daily');
    return pay;
  }

  /** A chapter's main path is finished: the chapter card's bonus (none if the economy has none). */
  creditChapter(): void {
    const bonus = this.economy.chapterBonus ?? 0;
    if (bonus > 0) this.change(bonus, 'chapter');
  }

  /**
   * Plants a piece (island home plan, slice 4): takes `price` coins, logged as `build`. Refused,
   * changing nothing, when the price isn't a positive whole number or the balance can't cover it,
   * so the balance never goes below zero.
   */
  spend(price: number): boolean {
    if (!Number.isInteger(price) || price <= 0 || price > this.coinsValue) return false;
    this.change(-price, 'build');
    return true;
  }

  private change(delta: number, why: CoinReason): void {
    this.coinsValue = Math.min(MAX_COINS, Math.max(0, this.coinsValue + delta));
    this.listener.coins?.(delta, this.coinsValue, why);
  }
}
