import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLAYER_CONFIG, solvePay, validateEvent } from '@firefly/core';
import type { E2EHooks } from '../src/ui/app.ts';
import { everyStatus } from '../test/status-samples.ts';
import { displayCell } from '../src/view/layout.ts';
import { dailyIndex } from '../src/state/days.ts';

/**
 * Smoke test for the friends build (Phase 2 plan, I): the game loads, a garden
 * is solved by real pointer taps on the canvas, a hint is bought, a cancelled
 * ad credits nothing, the board survives a reload, a rotation and a fold, the
 * keyboard plays, sound follows its mute rules, and the status card never
 * changes height on the narrowest phones.
 */

declare global {
  interface Window {
    __ff: E2EHooks;
  }
}

const { startingCoins, freeHints, hintsPerAd } = PLAYER_CONFIG.economy;
const economy = PLAYER_CONFIG.economy;
/** Launch-pack levels by id: their tier, and their pieces (a mushroom is `[row, col, number]`). */
const launchLevels = new Map((JSON.parse(readFileSync(join(import.meta.dirname, '../../../levels/launch.json'), 'utf8')) as {
  levels: { id: string; w: number; tier: number; twists?: { mushrooms?: [number, number, number][] } }[];
}).levels.map((l) => [l.id, l]));
/** A launch level's mushroom cells. */
const mushroomsOf = (id: string): number[] => {
  const l = launchLevels.get(id)!;
  return (l.twists?.mushrooms ?? []).map(([r, c]) => r * l.w + c);
};
/** What solving this garden pays by its difficulty (before any leaf). */
const payOf = (id: string): number => solvePay(economy, launchLevels.get(id)?.tier);

/** Every launch opens on the home screen: press its button to carry on into the garden. */
async function pastHome(page: Page): Promise<void> {
  await page.locator('.ff-home:not([hidden]) .ff-home-go').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
}

/**
 * How long the home's first show may take: drawing the whole chain's baked islands runs 5 to 7 s at
 * 1280 px in this headless Chromium's software rendering (as before the walled Orchard), past the
 * default 5 s under parallel load. On a real device it is a performance question, not this test's.
 */
const HOME_SHOW = 15_000;

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await pastHome(page);
  // Web fonts landing late can resize the card and move the board under a test's taps.
  await page.evaluate(() => document.fonts.ready);
}

const level = (page: Page) => page.evaluate(() => window.__ff.level()!);
/** The emote Pip shows on the home screen now, or null. */
const pipEmote = async (page: Page) => (await page.evaluate(() => window.__ff.homePip()))?.emote ?? null;

/** From the next load on, keeps every number the home's coin chip shows, in order (`coinCounts`). */
const recordCoinCounts = (page: Page) => page.addInitScript(() => {
  const seen: string[] = [];
  (window as unknown as { counts: string[] }).counts = seen;
  new MutationObserver(() => {
    const t = document.querySelector('.ff-home-coins-n')?.textContent;
    if (t && seen.at(-1) !== t) seen.push(t);
  }).observe(document, { subtree: true, childList: true, characterData: true });
});
const coinCounts = async (page: Page) => (await page.evaluate(() => (window as unknown as { counts: string[] }).counts)).map(Number);

/** Sets the saved balance before the game reads its save on the next load (an edit on the open page would be saved over). */
const setCoins = (page: Page, coins: number) => page.addInitScript((n) => {
  if (sessionStorage.getItem(`coins-${n}`)) return;
  sessionStorage.setItem(`coins-${n}`, '1');
  const key = 'firefly-garden:progress';
  const o = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
  o.coins = n;
  localStorage.setItem(key, JSON.stringify(o));
}, coins);

/** A real press held past the hold time on a cell (the player's own X); `to` drags on before letting go. */
async function holdCell(page: Page, cell: number, to: number[] = []): Promise<void> {
  const p = await page.evaluate((c) => window.__ff.cellPoint(c), cell);
  if (!p) throw new Error(`cell ${cell} is not on screen`);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(450);
  for (const t of to) {
    const q = await page.evaluate((c) => window.__ff.cellPoint(c), t);
    if (!q) throw new Error(`cell ${t} is not on screen`);
    await page.mouse.move(q.x, q.y, { steps: 6 });
  }
  await page.mouse.up();
}

/** A real pointer tap at a cell's centre on screen. */
async function tapCell(page: Page, cell: number): Promise<void> {
  const p = await page.evaluate((c) => window.__ff.cellPoint(c), cell);
  if (!p) throw new Error(`cell ${cell} is not on screen`);
  await page.mouse.click(p.x, p.y);
}

/**
 * Solve the garden on screen by real taps. A tap aims at where its cell is drawn now; if the board
 * moved between aiming and clicking (a late layout on a slow CI machine), the next round lifts any
 * stray firefly and places what's missing, so the test checks the game, not the timing.
 */
async function solveByTaps(page: Page): Promise<void> {
  for (let round = 0; round < 4 && !(await level(page)).solved; round++) {
    const l = await level(page);
    const answer = new Set(l.answer);
    // A tap on a stray firefly turns it into an X (never judged), which is as good as lifting it.
    for (const c of l.placed) if (!answer.has(c) && !l.locked.includes(c)) await tapCell(page, c);
    for (const c of l.answer) {
      const now = await level(page);
      if (now.solved) return;
      // A tile holding an X takes a tap to clear before the next places a firefly.
      if (now.marks.includes(c)) await tapCell(page, c);
      if (!now.placed.includes(c) && !now.locked.includes(c)) await tapCell(page, c);
    }
    await page.waitForTimeout(200);
  }
  await expect.poll(async () => (await level(page)).solved).toBe(true);
}

/**
 * Place one firefly on the board by a real tap, as a player would, and wait until it is there. A
 * tap that lands while the board is still moving (a late layout on a slow CI machine) misses its
 * tile; it is aimed afresh and tried again, so a test that leaves a firefly behind really has one.
 */
async function placeByTap(page: Page, cell: number): Promise<void> {
  for (let tries = 0; tries < 3; tries++) {
    const now = await level(page);
    if (now.placed.includes(cell)) return;
    // A stray tap may have crossed the tile out instead: one more tap clears it.
    if (now.marks.includes(cell)) await tapCell(page, cell);
    await tapCell(page, cell);
    await page.waitForTimeout(150);
  }
  await expect.poll(async () => (await level(page)).placed).toContain(cell);
}

/** Answer cells the player places (lanterns are already on the board and can't be tapped). */
const answerCells = async (page: Page) => (await level(page)).answer;

test('solves the first garden by tapping its answer, the complete card credits the coins, and Next moves on', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ff-home')).toBeVisible();
  expect((await page.evaluate(() => window.__ff.audio())).context).toBe('none'); // no sound before a gesture
  await pastHome(page);
  await page.evaluate(() => document.fonts.ready);
  const start = await page.evaluate(() => window.__ff.wallet());
  expect(start.coins).toBe(startingCoins);
  const l = await level(page);
  for (const c of l.answer) {
    if ((await level(page)).solved) break;
    await tapCell(page, c);
  }
  await expect.poll(async () => (await level(page)).solved).toBe(true);
  await expect(page.locator('.ff-complete')).toBeVisible();
  // The card waits out the board's celebration inert (a stray tap can't skip the garden), then
  // takes taps and focus.
  const panel = page.locator('.ff-complete-panel');
  expect(await panel.evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  await expect.poll(() => panel.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await expect(page.locator('.ff-complete-next')).toBeFocused();
  // Paid by the garden's difficulty, plus the leaf for a first solve without a hint.
  const paid = payOf(l.id) + economy.leaf!;
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(startingCoins + paid);
  await expect(page.locator('.ff-complete-chip')).toContainText(`+${paid}`);
  await expect(page.locator('.ff-complete-leaf')).toBeVisible();
  await expect(page.locator('.ff-complete-chip .ff-sr')).toHaveText(`${paid} coins earned, ${economy.leaf} of them a leaf for no hints`);
  // The garden doubler waits for every fifth garden.
  await expect(page.locator('.ff-complete-double')).toBeHidden();
  // The taps unlocked sound and played it (the landing chimes and the flourish).
  const audio = await page.evaluate(() => window.__ff.audio());
  expect(audio.context).toBe('running');
  expect(audio.played).toBeGreaterThan(0);
  // Tap to continue: nothing moves on by itself, Next does, and the wait is logged.
  await page.waitForTimeout(4500);
  expect((await level(page)).id).toBe(l.id);
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).not.toBe(l.id);
  const moves = (await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'continue');
  expect(moves).toEqual([expect.objectContaining({ level: l.id, choice: 'next' })]);
});

test('a hint on a board left for the island withholds the leaf when it is solved on return', async ({ page }) => {
  await open(page);
  const l = await level(page);
  await tapCell(page, l.answer[0]!); // a move, so leaving is a quit and the board is parked
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect.poll(async () => (await level(page)).hints).toBe(1);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await page.reload();
  await pastHome(page);
  await page.evaluate(() => document.fonts.ready);
  // The parked board is back with its own counters fresh, but the earlier hint still counts.
  expect((await level(page)).id).toBe(l.id);
  expect((await level(page)).hints).toBe(0);
  const before = (await page.evaluate(() => window.__ff.wallet())).coins;
  for (const c of l.answer) {
    if ((await level(page)).solved) break;
    if (!(await level(page)).placed.includes(c)) await tapCell(page, c);
  }
  await expect.poll(async () => (await level(page)).solved).toBe(true);
  await expect(page.locator('.ff-complete')).toBeVisible();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before + payOf(l.id));
  await expect(page.locator('.ff-complete-leaf')).toBeHidden();
});

test('the garden doubler: every fifth garden offers a video; a cancelled one pays nothing, a finished one doubles the garden, leaf and all', async ({ page }) => {
  await open(page);
  const ch1 = (await page.evaluate(() => window.__ff.chapters()))[0]!;
  const fifth = ch1[economy.doublerEvery! - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: ch1.slice(0, economy.doublerEvery! - 1), id: fifth });
  await expect.poll(async () => (await level(page)).id).toBe(fifth);
  const before = (await page.evaluate(() => window.__ff.wallet())).coins;
  await solveByTaps(page);
  const garden = payOf(fifth) + economy.leaf!;
  const double = page.getByRole('button', { name: 'Watch a video to double this garden’s coins' });
  await expect(double).toBeVisible();
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  // Next stays the main button: focus goes there, not to the offer.
  await expect(page.locator('.ff-complete-next')).toBeFocused();

  // Cancelled: nothing paid, the offer stays, and nothing on the card moves on while the ad plays.
  await page.evaluate(() => {
    window.__ff.platform.adMs = 800;
    window.__ff.platform.queueRewarded('cancel');
  });
  // (By keyboard: Shift+Tab from Next passes Garden, then reaches the offer.)
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.ff-complete-map')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(double).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__ff.platform.adShowing)).toBe(true);
  await expect(page.locator('.ff-complete-next')).toBeDisabled();
  await expect(page.locator('.ff-complete-map')).toBeDisabled();
  await expect.poll(() => page.evaluate(() => window.__ff.platform.adShowing)).toBe(false);
  await expect(double).toBeEnabled();
  await expect(double).toBeFocused(); // a keyboard player is back on the offer
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before + garden);

  // Finished: the garden's coins once more, the leaf included; the chip shows the doubled total.
  await page.keyboard.press('Enter');
  await expect(double).toBeHidden();
  await expect(page.locator('.ff-complete-next')).toBeFocused();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before + garden * 2);
  await expect(page.locator('.ff-complete-chip')).toContainText(`+${garden * 2}`);
  await expect(page.locator('.ff-complete-chip .ff-sr')).toHaveText(`${garden * 2} coins earned, doubled, ${economy.leaf! * 2} of them a leaf for no hints`);
  await expect(page.locator('.ff-coins')).toContainText(String(before + garden * 2));
  await expect(page.locator('.ff-complete-next')).toBeEnabled();
  const events = await page.evaluate(() => window.__ff.events());
  // One offer, taken (the retry after the cancel is the same offer): the ad events say how each went.
  expect(events.filter((e) => e.type === 'offer')).toEqual([expect.objectContaining({ kind: 'garden-doubler', choice: 'watch' })]);
  expect(events.filter((e) => e.type === 'ad').map((e) => e.completed)).toEqual([false, true]);
  expect(events.filter((e) => e.type === 'coins').at(-1)).toEqual(expect.objectContaining({ why: 'garden-doubler', delta: garden }));
  // Moving on after a paid double logs no decline.
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).not.toBe(fifth);
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'offer')).toHaveLength(1);
});

for (const [w, h] of [[320, 568], [740, 360]] as const) {
  test(`the garden doubler fits the complete card at ${w} × ${h}: coins, the offer and both buttons on screen`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    const ch1 = (await page.evaluate(() => window.__ff.chapters()))[0]!;
    await page.evaluate(({ ids, id }) => {
      window.__ff.markSolved(ids);
      window.__ff.openLevel(id);
    }, { ids: ch1.slice(0, economy.doublerEvery! - 1), id: ch1[economy.doublerEvery! - 1]! });
    await page.waitForTimeout(300);
    await solveByTaps(page);
    await expect(page.locator('.ff-complete-double')).toBeVisible();
    await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    await page.waitForTimeout(600); // the card's rise has settled
    for (const sel of ['.ff-complete-chip', '.ff-complete-double', '.ff-complete-map', '.ff-complete-next']) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.y, sel).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, sel).toBeLessThanOrEqual(h);
      expect(box.x + box.width, sel).toBeLessThanOrEqual(w);
    }
    // Nothing on the card spills out of its panel.
    const panel = (await page.locator('.ff-complete-panel').boundingBox())!;
    const next = (await page.locator('.ff-complete-next').boundingBox())!;
    expect(next.y + next.height).toBeLessThanOrEqual(panel.y + panel.height);
  });
}

test('a garden already solved, played again, never offers the doubler', async ({ page }) => {
  await open(page);
  const ch1 = (await page.evaluate(() => window.__ff.chapters()))[0]!;
  const fifth = ch1[economy.doublerEvery! - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: ch1.slice(0, economy.doublerEvery!), id: fifth });
  await expect.poll(async () => (await level(page)).id).toBe(fifth);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await expect(page.locator('.ff-complete-double')).toBeHidden();
});

test('moving on past the garden doubler logs it declined, and the next garden offers none', async ({ page }) => {
  await open(page);
  const ch1 = (await page.evaluate(() => window.__ff.chapters()))[0]!;
  const fifth = ch1[economy.doublerEvery! - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: ch1.slice(0, economy.doublerEvery! - 1), id: fifth });
  await expect.poll(async () => (await level(page)).id).toBe(fifth);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete-double')).toBeVisible();
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).not.toBe(fifth);
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'offer')).toEqual([
    expect.objectContaining({ kind: 'garden-doubler', choice: 'decline' }),
  ]);
  expect((await page.evaluate(() => window.__ff.platform.calls)).rewarded).toBe(0);
  // Never twice in a row.
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await expect(page.locator('.ff-complete-double')).toBeHidden();
});

test('the welcome-back gift: none on the first day, once on a later day, never twice that day or with the clock moved back', async ({ page }) => {
  const day = (d: number) => new Date(2026, 11, d, 10, 0);
  await page.clock.setFixedTime(day(11));
  await page.goto('/');
  await expect(page.locator('.ff-home')).toBeVisible();
  await expect(page.locator('.ff-home-gift')).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(startingCoins);
  await page.waitForTimeout(400); // the validated save is written back

  // The next morning: Pip has it ready, credited as the home opens and shown beside the coins,
  // which count up through it (B5). Every count the chip shows is kept, from before the page runs.
  await recordCoinCounts(page);
  await page.clock.setFixedTime(day(12));
  await page.reload();
  const gift = page.locator('.ff-home-gift');
  await expect(gift).toBeVisible();
  await expect(gift).toHaveText(`+${economy.welcome} from the fireflies`);
  await expect(page.locator('.ff-home-coins-n')).toHaveText(String(startingCoins + economy.welcome!));
  const counts = await coinCounts(page);
  expect(counts.some((n) => n > startingCoins && n < startingCoins + economy.welcome!)).toBe(true);
  // It waits past the old 4.2 s for the player, and goes on their first tap.
  await page.waitForTimeout(5000);
  await expect(gift).toBeVisible();
  const sky = (await page.locator('.ff-home-stage').boundingBox())!;
  await page.mouse.click(sky.x + 10, sky.y + sky.height * 0.45);
  await expect(gift).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(startingCoins + economy.welcome!);
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'coins').at(-1)).toEqual(expect.objectContaining({ why: 'welcome', delta: economy.welcome }));
  await page.waitForTimeout(400);

  // Again the same day, and with the clock moved back: nothing more.
  await page.reload();
  await expect(page.locator('.ff-home')).toBeVisible();
  await expect(gift).toBeHidden();
  await page.clock.setFixedTime(day(11));
  await page.reload();
  await expect(page.locator('.ff-home')).toBeVisible();
  await expect(gift).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(startingCoins + economy.welcome!);
});

test('the welcome-back gift on a small phone with a big balance stays clear of the gear, and a tab left open overnight gets it once', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const at = (d: number, h: number) => new Date(2026, 11, d, h, 0);
  await page.clock.setFixedTime(at(11, 22));
  await page.goto('/');
  await expect(page.locator('.ff-home')).toBeVisible();
  await page.waitForTimeout(400);
  // A balance of four digits widens the coin pill.
  // (Written as the next load starts: the page saves itself on the way out.)
  await page.addInitScript(() => {
    if (sessionStorage.getItem('rich')) return;
    sessionStorage.setItem('rich', '1');
    const key = 'firefly-garden:progress';
    const o = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
    o.coins = 9990;
    localStorage.setItem(key, JSON.stringify(o));
  });
  await page.reload();
  await expect(page.locator('.ff-home-coins-n')).toHaveText('9990');
  await page.waitForTimeout(400);

  // Left open overnight: hidden at 22:00, back at 10:00 the next day, still on the island.
  const setHidden = (hidden: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  await page.clock.setFixedTime(at(12, 10));
  await setHidden(false);
  const gift = page.locator('.ff-home-gift');
  await expect(gift).toBeVisible();
  await expect(page.locator('.ff-home-coins-n')).toHaveText(String(9990 + economy.welcome!));
  const chip = (await gift.boundingBox())!, gear = (await page.locator('.ff-island-gear').boundingBox())!;
  expect(chip.x).toBeGreaterThanOrEqual(gear.x + gear.width);
  expect(chip.x + chip.width).toBeLessThanOrEqual(320);
  // Untouched, it goes on its own after 8 s (B5).
  await page.waitForTimeout(5000);
  await expect(gift).toBeVisible();
  await expect(gift).toBeHidden({ timeout: 5000 });
  // Showing the island again that day gifts nothing more.
  await page.locator('.ff-home:not([hidden]) .ff-home-go').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(gift).toBeHidden();
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'coins' && e.why === 'welcome')).toHaveLength(1);
});

test('under reduced motion the welcome gift shows the new balance at once and goes on the first key', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await page.goto('/');
  await page.waitForFunction(() => localStorage.getItem('firefly-garden:progress') !== null);
  await page.waitForTimeout(400);
  await recordCoinCounts(page);
  await page.clock.setFixedTime(new Date(2026, 11, 12, 10, 0));
  await page.reload();
  const gift = page.locator('.ff-home-gift');
  await expect(gift).toBeVisible();
  // No count: the chip goes straight to the new balance.
  await expect(page.locator('.ff-home-coins-n')).toHaveText(String(startingCoins + economy.welcome!));
  const counts = await coinCounts(page);
  expect(counts.filter((n) => n > startingCoins && n < startingCoins + economy.welcome!)).toEqual([]);
  // Pip dozed while you were away (B11), and stays asleep as long as the gift stays, drawing no frames.
  expect(await pipEmote(page)).toBe('doze');
  await page.waitForTimeout(500);
  const asleep = await page.evaluate(() => window.__ff.homeFrames());
  await page.waitForTimeout(8500);
  await expect(gift).toBeVisible();
  expect(await pipEmote(page)).toBe('doze');
  expect(await page.evaluate(() => window.__ff.homeFrames())).toBe(asleep);
  await page.keyboard.press('Shift');
  await expect(gift).toBeHidden();
  // Putting the gift away wakes Pip with a wave.
  expect(await pipEmote(page)).toBe('wave');
  await ctx.close();
});

const dailyOn = (day: string) => `d-${String(dailyIndex(day, 366)).padStart(3, '0')}`;

test('a retry left waiting behind the island keeps its fireflies through today\'s garden', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await open(page);
  const [ch1, ch2] = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: [...ch1!, ...ch2!.slice(0, 2)], id: ch2![2]! });
  await expect.poll(async () => (await level(page)).id).toBe(ch2![2]);
  await page.evaluate(() => document.fonts.ready);
  await tapCell(page, (await level(page)).answer[0]!);
  await expect.poll(async () => (await level(page)).placed.length).toBe(1);
  // Left with a firefly on it: parked. The path serves a breather, then the retry, fireflies and all.
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await page.locator('.ff-home-go').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
  for (let i = 0; i < 3 && (await level(page)).id !== ch2![2]; i++) {
    await solveByTaps(page);
    await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    await page.locator('.ff-complete-next').click();
    await expect.poll(async () => (await level(page)).solved).toBe(false);
  }
  expect((await level(page)).id).toBe(ch2![2]);
  expect((await level(page)).placed).toHaveLength(1);
  // Untouched this time, it waits behind the island while today's garden is played.
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await page.locator('.ff-home-daily').click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-11'));
  await solveByTaps(page);
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).toBe(ch2![2]);
  expect((await level(page)).placed).toHaveLength(1);
  // Every garden put on the board was taken off it: each level_start has its level_end.
  const ev = await page.evaluate(() => window.__ff.events());
  expect(ev.filter((e) => e.type === 'level_start').length).toBe(ev.filter((e) => e.type === 'level_end').length + 1);
});

test('the daily garden: offered once chapter 1 glows, kept mid-play in its own slot, paid once a day, and Next carries on the path', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const daily = page.locator('.ff-home-daily');
  // Not before chapter 1 is finished. A path board with a firefly is left waiting.
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: chapters[0]!.slice(0, -1), id: chapters[0]!.at(-1)! });
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(daily).toBeHidden();
  await page.locator('.ff-home-go').click();
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters[0]!);
  await page.evaluate((id) => window.__ff.openLevel(id), chapters[1]![0]!);
  await expect.poll(async () => (await level(page)).id).toBe(chapters[1]![0]);
  await page.evaluate(() => document.fonts.ready);
  await placeByTap(page, (await level(page)).answer[0]!);
  // Saved as the current board; the island opens over it after a reload.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(daily).toBeVisible();
  await expect(daily).toHaveAccessibleName("Today's garden");

  // Today's garden: a firefly, then back to the island. It waits in its own slot, through a reload.
  await daily.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-11'));
  await expect(page.locator('.ff-title')).toHaveText("Today's garden");
  await expect(page.locator('.ff-chapter-label')).toContainText('The Rose Bed');
  await placeByTap(page, (await level(page)).answer[0]!);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(daily).toHaveAccessibleName("Back to today's garden");
  await page.waitForTimeout(400);
  await page.reload();
  await expect(daily).toHaveAccessibleName("Back to today's garden");
  await daily.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-11'));
  expect((await level(page)).placed).toHaveLength(1);
  // A reload while it is on the board keeps it too.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(daily).toHaveAccessibleName("Back to today's garden");
  await daily.click();
  await expect.poll(async () => (await level(page)).placed.length).toBe(1);
  await page.evaluate(() => document.fonts.ready);

  // Solved: the day's coins, flat (no leaf, no doubler), and the policy never hears of it.
  const before = (await page.evaluate(() => window.__ff.wallet())).coins;
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before + economy.daily!);
  await expect(page.locator('.ff-complete-title')).toHaveText("Today's garden is glowing!");
  await expect(page.locator('.ff-complete-sub')).toHaveText(/^Solved in \d+:\d\d\.$/);
  await expect(page.locator('.ff-complete-double')).toBeHidden();
  const events = await page.evaluate(() => window.__ff.events());
  expect(events.filter((e) => e.type === 'daily').map((e) => e.outcome)).toEqual(['quit', 'solved']);
  expect(events.filter((e) => e.type === 'coins').at(-1)).toEqual(expect.objectContaining({ why: 'daily', delta: economy.daily }));
  expect(events.filter((e) => e.type === 'level_start').at(-1)).toEqual(expect.objectContaining({ reason: 'daily' }));
  expect(await page.evaluate((id) => window.__ff.isSolved(id), dailyOn('2026-12-11'))).toBe(false);
  // Next carries on the path: the board left for the island comes back with its firefly.
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).toBe(chapters[1]![0]);
  expect((await level(page)).placed).toHaveLength(1);

  // Done for today: no button, even after a reload. Tomorrow brings the next garden, paid again.
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(daily).toBeHidden();
  await page.reload();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(daily).toBeHidden();
  await page.clock.setFixedTime(new Date(2026, 11, 12, 9, 0));
  await page.reload();
  await daily.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-12'));
  await page.evaluate(() => document.fonts.ready);
  const next = (await page.evaluate(() => window.__ff.wallet())).coins;
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(next + economy.daily!);
});

test('a daily left from yesterday gives way to today\'s, and a clock moved back pays no second daily', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 23, 0));
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters[0]!);
  await page.reload();
  const daily = page.locator('.ff-home-daily');
  await daily.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-11'));
  await page.evaluate(() => document.fonts.ready);
  await tapCell(page, (await level(page)).answer[0]!);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await page.waitForTimeout(400);
  // After midnight yesterday's board is gone: today's garden starts fresh.
  await page.clock.setFixedTime(new Date(2026, 11, 12, 8, 0));
  await page.reload();
  await expect(daily).toHaveAccessibleName("Today's garden");
  await daily.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-12'));
  expect((await level(page)).placed).toHaveLength(0);
  await page.evaluate(() => document.fonts.ready);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  // The clock moved back a day: nothing is offered until the day already paid has passed.
  await page.clock.setFixedTime(new Date(2026, 11, 11, 12, 0));
  await page.waitForTimeout(400);
  await page.reload();
  await expect(daily).toBeHidden();
});

test('planting: an affordable spot glows, the sheet plants a look for its price once, it stays after a reload, and a swap is free', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await page.goto('/');
  await expect(page.locator('.ff-home')).toBeVisible();
  // A new garden: chapter 1's spots are open and the starting coins cover the path.
  const path = page.locator('.ff-island-spot-item[data-spot="path"]');
  await expect(path).toHaveAttribute('data-state', 'open');
  await expect(path).toHaveAttribute('data-afford', 'true');
  // Chapter 3's and chapter 5's spots (the lamps, the bridge landing) are not offered yet.
  await expect(page.locator('.ff-island-spot-item[data-spot="lamps"], .ff-island-spot-item[data-spot="bridge"]')).toHaveCount(0);
  await expect(page.locator('.ff-home-sprout')).toBeVisible();
  // The path is the one spot shown by default (B3): a restore spot, the cheapest.
  await expect(path).toHaveAttribute('data-suggested', 'true');
  const before = (await page.evaluate(() => window.__ff.wallet())).coins;

  await path.locator('button').click();
  const sheet = page.locator('.ff-plant');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.ff-sheet-title')).toHaveText('The garden path');
  await expect(sheet.locator('.ff-plant-look')).toHaveCount(3);
  await expect(sheet.locator('.ff-plant-after')).toHaveText(`${before - 30} left after`);
  // Not now plants nothing.
  await sheet.getByRole('button', { name: 'Not now' }).click();
  await expect(sheet).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before);

  await path.locator('button').click();
  await sheet.getByRole('radio', { name: 'Gravel' }).click();
  await expect(sheet.getByRole('radio', { name: 'Gravel' })).toHaveAttribute('aria-checked', 'true');
  await sheet.locator('.ff-plant-go').click();
  await expect(sheet).toBeHidden();
  // Focus comes back to the spot's button (now a swap), never lost to the page.
  await expect(path.locator('button')).toBeFocused();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before - 30);
  await expect(page.locator('.ff-home-coins-n')).toHaveText(String(before - 30));
  await expect(path).toHaveAttribute('data-state', 'planted');
  const builds = () => page.evaluate(() => window.__ff.events().filter((e) => e.type === 'build' || (e.type === 'coins' && e.why === 'build')));
  expect(await builds()).toEqual([
    expect.objectContaining({ type: 'coins', delta: -30, balance: before - 30, why: 'build' }),
    expect.objectContaining({ type: 'build', island: 'rose-bed', spot: 'path', piece: 'gravel', price: 30, balance: before - 30 }),
  ]);
  for (const e of await page.evaluate(() => window.__ff.events())) expect(validateEvent(e)).toEqual([]);

  // Saved: after a reload the path is still planted, and the coins still spent.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(path).toHaveAttribute('data-state', 'planted');
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before - 30);

  // A swap: the planted look is chosen, and changing it costs nothing.
  await path.locator('button').click();
  await expect(sheet.getByRole('radio', { name: 'Gravel' })).toHaveAttribute('aria-checked', 'true');
  await expect(sheet.locator('.ff-plant-money')).toBeHidden();
  await expect(sheet.locator('.ff-plant-go')).toHaveText('Keep this look');
  await sheet.getByRole('radio', { name: 'Moss steps' }).click();
  await expect(sheet.locator('.ff-plant-go')).toHaveText('Change it, free');
  await sheet.locator('.ff-plant-go').click();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(before - 30);
  await expect.poll(async () => (await builds()).at(-1)).toEqual(expect.objectContaining({ type: 'build', spot: 'path', piece: 'moss', price: 0 }));
});

test('planting on the Orchard: its own spots open by its own chapters, a piece is planted there and saved beside the Rose Bed\'s', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  // The Rose Bed and the Orchard's first chapter finished; plenty of coins.
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters.slice(0, 6).flat());
  await page.waitForTimeout(400);
  // Edited before the game reads it (an edit on the open page would be saved over as it unloads).
  await page.addInitScript(() => {
    if (sessionStorage.getItem('rich')) return;
    sessionStorage.setItem('rich', '1');
    const key = 'firefly-garden:progress';
    const o = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
    o.coins = 900;
    o.worldsSeen = ['rose-bed'];
    o.planted = { 'rose-bed': { path: 'gravel' } };
    localStorage.setItem(key, JSON.stringify(o));
  });
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  // The Orchard's chapter 1 and 2 spots, none of the Rose Bed's; chapter 3's lamps not yet.
  const mill = page.locator('.ff-island-spot-item[data-spot="windmill"]');
  await expect(mill).toHaveAttribute('data-state', 'open');
  await expect(page.locator('.ff-island-spot-item[data-spot="row-1"]')).toHaveAttribute('data-state', 'open');
  await expect(page.locator('.ff-island-spot-item[data-spot="lamps"], .ff-island-spot-item[data-spot="cider"], .ff-island-spot-item[data-spot="bed-1"]')).toHaveCount(0);

  await page.locator('.ff-home-sprout').click();
  await mill.locator('button').click();
  const sheet = page.locator('.ff-plant');
  await expect(sheet.locator('.ff-sheet-title')).toHaveText('The windmills');
  await sheet.locator('.ff-plant-go').click();
  await expect(sheet).toBeHidden();
  await expect(mill).toHaveCount(0);
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(900 - 115);
  const builds = await page.evaluate(() => window.__ff.events().filter((e) => e.type === 'build'));
  expect(builds).toEqual([expect.objectContaining({ island: 'orchard', spot: 'windmill', piece: 'mill', price: 115 })]);
  for (const e of await page.evaluate(() => window.__ff.events())) expect(validateEvent(e)).toEqual([]);

  // Saved per island: the Rose Bed's planting kept beside the Orchard's, and both after a reload.
  await page.waitForTimeout(400);
  const saved = await page.evaluate(() => (JSON.parse(localStorage.getItem('firefly-garden:progress')!) as { planted: unknown }).planted);
  expect(saved).toEqual({ 'rose-bed': { path: 'gravel' }, orchard: { windmill: 'mill' } });
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  await expect(mill).toHaveCount(0);
  await expect(page.locator('.ff-island-spot-item[data-spot="row-1"]')).toHaveAttribute('data-state', 'open');
});

test('planting: the welcome gift landing while the island is open makes a spot glow at once', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await page.goto('/');
  await page.waitForFunction(() => localStorage.getItem('firefly-garden:progress') !== null);
  // 25 coins: nothing open is affordable (the path is 30) until the next day's gift of 10.
  await setCoins(page, 25);
  await page.reload();
  await expect(page.locator('.ff-island-spot-item[data-spot="path"]')).toHaveAttribute('data-afford', 'false');
  // The Plant button shows while any spot is open, affordable or not (B3); no spot glows.
  await expect(page.locator('.ff-home-sprout')).toBeVisible();
  await expect(page.locator('.ff-island-spot-item[data-suggested="true"]')).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.clock.setFixedTime(new Date(2026, 11, 12, 10, 0));
  await page.reload();
  await expect(page.locator('.ff-home-coins-n')).toHaveText(String(25 + economy.welcome!));
  await expect(page.locator('.ff-island-spot-item[data-spot="path"]')).toHaveAttribute('data-afford', 'true');
  await expect(page.locator('.ff-island-spot-item[data-spot="path"]')).toHaveAttribute('data-suggested', 'true');
  await expect(page.locator('.ff-island-spot-item[data-spot="path"] button')).toBeVisible();
});

test('planting: one spot glows, the Plant button shows the rest, and a tap elsewhere puts them away but a drag does not (B3)', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await page.goto('/');
  await page.waitForFunction(() => localStorage.getItem('firefly-garden:progress') !== null);
  await setCoins(page, 215);
  await page.reload();
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  const plant = page.locator('.ff-home-sprout'), spots = page.locator('.ff-island-spot-item[data-state="open"] button');
  // 215 coins cover every open spot, yet one glows: the path (restore first).
  expect(await page.locator('.ff-island-spot-item[data-afford="true"]').count()).toBeGreaterThan(1);
  await expect(spots.filter({ visible: true })).toHaveCount(1);
  await expect(page.locator('.ff-island-spot-item[data-spot="path"] button')).toBeVisible();
  await expect(plant).toHaveAccessibleName('Places to plant');
  await expect(plant).toHaveAttribute('aria-expanded', 'false');
  // The Plant button shows them all.
  await plant.click();
  await expect(plant).toHaveAttribute('aria-expanded', 'true');
  const all = await spots.count();
  await expect(spots.filter({ visible: true })).toHaveCount(all);
  // A drag across the island leaves them out.
  const box = (await page.locator('.ff-home-stage').boundingBox())!;
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(c.x - 20 * i, c.y);
  await page.mouse.up();
  await expect(plant).toHaveAttribute('aria-expanded', 'true');
  await expect(spots.filter({ visible: true })).toHaveCount(all);
  // A tap elsewhere puts them away: the path alone again.
  await page.mouse.click(box.x + 10, box.y + box.height * 0.45);
  await expect(plant).toHaveAttribute('aria-expanded', 'false');
  await expect(spots.filter({ visible: true })).toHaveCount(1);
  // From the keyboard: a spot shown and focused, then put away, hands focus to the Plant button.
  await plant.focus();
  await page.keyboard.press('Enter');
  const bed = page.locator('.ff-island-spot-item[data-spot="bed-1"] button');
  await bed.focus();
  // Put away without a press that would itself move focus: the code must hand it over.
  await plant.evaluate((b) => (b as HTMLElement).click());
  await expect(plant).toHaveAttribute('aria-expanded', 'false');
  await expect(plant).toBeFocused();
});

test('planting: a spot the coins don\'t cover can\'t be planted, and a piece drops in with motion and lands still without', async ({ page, browser }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await page.goto('/');
  await page.waitForFunction(() => localStorage.getItem('firefly-garden:progress') !== null);
  await setCoins(page, 35);
  await page.reload();
  // 35 coins: the path (30) glows, the front bed (45) is open but doesn't.
  await expect(page.locator('.ff-island-spot-item[data-spot="path"]')).toHaveAttribute('data-afford', 'true');
  const bed = page.locator('.ff-island-spot-item[data-spot="bed-1"]');
  await expect(bed).toHaveAttribute('data-afford', 'false');
  await page.locator('.ff-home-sprout').click();
  await bed.locator('button').click();
  const sheet = page.locator('.ff-plant');
  await expect(sheet.locator('.ff-plant-after')).toHaveText('10 more to go');
  await expect(sheet.locator('.ff-plant-go')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // With motion, the corner tree drops in over the island, then is baked in.
  await setCoins(page, 200);
  await page.reload();
  await page.locator('.ff-home-sprout').click();
  await page.locator('.ff-island-spot-item[data-spot="tree-1"] button').click();
  // Watched rather than polled: on a busy machine the 0.9 s drop can be over before a poll.
  await page.evaluate(() => {
    const w = window as unknown as { dropped: number };
    w.dropped = 0;
    new MutationObserver((rs) => {
      for (const r of rs) for (const n of r.addedNodes) if (n instanceof HTMLElement && n.classList.contains('ff-island-piece')) w.dropped++;
    }).observe(document.querySelector('.ff-home')!, { childList: true });
  });
  await sheet.locator('.ff-plant-go').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { dropped: number }).dropped)).toBe(1);
  await expect(page.locator('.ff-island-piece')).toHaveCount(0);
  await expect(page.locator('.ff-island-spot-item[data-spot="tree-1"]')).toHaveAttribute('data-state', 'planted');

  // Without motion it is simply there: nothing drops, no pollen.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const still = await ctx.newPage();
  await still.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await still.goto('/');
  await still.locator('.ff-home-sprout').click();
  await still.locator('.ff-island-spot-item[data-spot="tree-1"] button').click();
  await still.evaluate(() => {
    const w = window as unknown as { dropped: number };
    w.dropped = 0;
    new MutationObserver((rs) => {
      for (const r of rs) for (const n of r.addedNodes) if (n instanceof HTMLElement && /ff-island-(piece|pollen)/.test(n.className)) w.dropped++;
    }).observe(document.querySelector('.ff-home')!, { childList: true });
  });
  await still.locator('.ff-plant .ff-plant-go').click();
  await expect(still.locator('.ff-island-spot-item[data-spot="tree-1"]')).toHaveAttribute('data-state', 'planted');
  await still.waitForTimeout(300);
  expect(await still.evaluate(() => (window as unknown as { dropped: number }).dropped)).toBe(0);
  await ctx.close();
});

test('three free one-tap hints per garden, then a video: a cancelled ad credits nothing and is silent; a finished one credits hints; coins never pay', async ({ page }) => {
  await open(page);
  // The last garden of the build: big enough that three hints and a few fireflies leave it unsolved.
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((lid) => window.__ff.openLevel(lid), chapters.at(-1)!.at(-1)!);
  const l = await level(page);
  await tapCell(page, l.answer[0]!); // a gesture, so sound is on
  for (let n = 1; n <= freeHints; n++) {
    await page.getByRole('button', { name: /^Hint/ }).click();
    // One tap: no sheet while the garden's free hints last.
    await expect.poll(async () => (await level(page)).hints).toBe(n);
    await expect(page.getByRole('dialog')).toBeHidden();
    // A firefly of the player's between hints, so a pointing hint is never asked twice.
    const now = await level(page);
    const next = now.answer.find((c) => !now.placed.includes(c));
    if (next !== undefined) await tapCell(page, next);
  }
  expect((await level(page)).placed.length).toBeGreaterThan(0);
  expect((await level(page)).locked).toEqual([]); // a hint never places a firefly
  expect(await page.evaluate(() => window.__ff.wallet())).toEqual({ coins: startingCoins, bank: 0 });
  const afterFree = await level(page);

  // Not now: the sheet closes, nothing changes, and the offer is logged as declined.
  await page.getByRole('button', { name: /^Hint/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect((await level(page)).hints).toBe(afterFree.hints);

  // Cancelled ad: no credit, no hint, and sound muted while it shows.
  await page.evaluate(() => {
    window.__ff.platform.adMs = 1200;
    window.__ff.platform.queueRewarded('cancel', 'complete');
  });
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(page.getByRole('dialog')).toContainText(`${freeHints} free hints are used`);
  await page.getByRole('dialog').getByRole('button', { name: /Watch a video/ }).click();
  await expect.poll(() => page.evaluate(() => window.__ff.platform.adShowing)).toBe(true);
  expect((await page.evaluate(() => window.__ff.audio())).reasons).toContain('ad');
  await expect.poll(async () => (await page.evaluate(() => window.__ff.audio())).context).not.toBe('running');
  await expect.poll(() => page.evaluate(() => window.__ff.platform.adShowing)).toBe(false);
  expect(await page.evaluate(() => window.__ff.wallet())).toEqual({ coins: startingCoins, bank: 0 });
  expect((await level(page)).hints).toBe(afterFree.hints);
  expect((await level(page)).crossed).toEqual(afterFree.crossed);
  expect((await page.evaluate(() => window.__ff.audio())).reasons).not.toContain('ad');

  // Finished ad: the hints are credited, one is used right away, the rest are saved.
  await page.getByRole('button', { name: /^Hint/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Watch a video/ }).click();
  await expect.poll(() => page.evaluate(() => window.__ff.wallet().bank)).toBe(hintsPerAd - 1);
  await expect.poll(async () => (await level(page)).hints).toBe(freeHints + 1);
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(startingCoins);
  // Each time the sheet offered the video, the choice was logged.
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'offer').map((e) => `${e.kind}:${e.choice}`))
    .toEqual(['hint-video:decline', 'hint-video:watch', 'hint-video:watch']);
});

/** Open the first garden of the first three chapters whose next hint is the kind asked for. */
async function openWhereHintIs(page: Page, kind: 'cross' | 'point'): Promise<string> {
  const chapters = await page.evaluate(() => window.__ff.chapters());
  for (const id of chapters.slice(0, 3).flat()) {
    await page.evaluate((lid) => window.__ff.openLevel(lid), id);
    if ((await page.evaluate(() => window.__ff.peekHint())) === kind) return id;
  }
  throw new Error(`no garden opens with a ${kind} hint`);
}

test('a hint crosses tiles out and says why; tapping a hint X says it again; undo, reset and reload keep them', async ({ page }) => {
  await open(page);
  const id = await openWhereHintIs(page, 'cross');
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect.poll(async () => (await level(page)).crossed.length).toBeGreaterThan(0);
  await expect(page.getByRole('dialog')).toBeHidden(); // one tap
  const l = await level(page);
  expect(l.id).toBe(id);
  expect(l.placed).toEqual([]);
  // Every X is a tile outside the answer, and the card says so with the reason.
  for (const c of l.crossed) expect(l.answer).not.toContain(c);
  const status = page.locator('.ff-status-text');
  await expect(page.locator('.ff-status-title')).toHaveText(/^No firefl(y|ies) on th(is|ese) tiles?$/);
  // The lead reason; tapping that X brings back its own reason (the lead's) under its own title.
  const reason = (await page.locator('.ff-status-sub').textContent())!;
  // A move replaces the hint's line; tapping one of its X marks brings the reason back, and is not a move.
  const free = l.answer[0]!;
  await tapCell(page, free);
  await expect(status).not.toContainText(/No firefl(y|ies) on th/);
  const placedBefore = (await level(page)).placed;
  await tapCell(page, l.crossed[0]!);
  await expect.poll(async () => (await level(page)).notice).toBe('hint');
  await expect(page.locator('.ff-status-sub')).toHaveText(reason);
  expect((await level(page)).placed).toEqual(placedBefore);
  // A hold that starts on a hint's X marks nothing, so its drag never erases the player's own X.
  const mine = l.paths.find((p) => !l.crossed.includes(p) && !l.answer.includes(p));
  if (mine !== undefined) {
    await holdCell(page, mine);
    expect((await level(page)).marks).toEqual([mine]);
    await holdCell(page, l.crossed[0]!, [mine]);
    expect((await level(page)).marks).toEqual([mine]);
    await holdCell(page, mine); // clear it again
  }
  // The paid X marks are locked: reset and undo leave them.
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  expect((await level(page)).placed).toEqual([free]);
  expect((await level(page)).crossed).toEqual(l.crossed);
  // And they are saved.
  await page.waitForTimeout(800);
  await page.reload();
  await pastHome(page);
  expect((await level(page)).crossed).toEqual(l.crossed);
});

test('a pointing hint rings a bush or tile and places nothing; asking again is free and says it another way', async ({ page }) => {
  await open(page);
  await openWhereHintIs(page, 'point');
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(page.locator('.ff-status-title')).toHaveText(/^Look /);
  const l = await level(page);
  expect(l.placed).toEqual([]);
  expect(l.crossed).toEqual([]);
  expect(l.hints).toBe(1);
  const first = await page.locator('.ff-status-sub').textContent();
  // Again, with nothing changed: the same ring, said another way (so the button never seems dead),
  // and no hint used.
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('.ff-status-title')).toHaveText('Same hint, a closer look');
  await expect(page.locator('.ff-status-sub')).not.toHaveText(first ?? '');
  expect((await level(page)).hints).toBe(1);
  expect((await level(page)).notice).toBe('hint');
});

test('a tap places or lifts a firefly and leaves no X; holding a tile marks your own X, dragging paints more; free, undoable and saved', async ({ page }) => {
  await open(page);
  const l = await level(page);
  const c = l.answer[0]!;
  await tapCell(page, c);
  expect(await level(page)).toMatchObject({ placed: [c], marks: [] });
  const jar = (await level(page)).remaining;
  await tapCell(page, c);
  // Lifting a firefly is not a deduction: no X is left behind.
  expect(await level(page)).toMatchObject({ placed: [], marks: [] });
  await holdCell(page, c);
  expect(await level(page)).toMatchObject({ placed: [], marks: [c] });
  // An X takes nothing from the jar, and an X on an answer tile is never judged.
  expect((await level(page)).remaining).toBe(jar + 1);
  expect((await level(page)).notice).toBeNull();
  // A tap on your own X clears it.
  await tapCell(page, c);
  expect((await level(page)).marks).toEqual([]);
  // Hold and drag: every tile passed gets the same X.
  // Two neighbours in a row, so the drag passes over nothing else.
  const a = l.paths.find((p) => p !== c && p + 1 !== c && l.paths.includes(p + 1) && Math.floor(p / l.w) === Math.floor((p + 1) / l.w));
  const b = a! + 1;
  await holdCell(page, a!, [b]);
  expect([...(await level(page)).marks].sort((x, y) => x - y)).toEqual([a!, b!].sort((x, y) => x - y));
  // Undo takes back the drag's last X; holding a marked tile clears it.
  await page.getByRole('button', { name: 'Undo' }).click();
  expect((await level(page)).marks).toEqual([a!]);
  // Right-click marks on desktop.
  const rp = await page.evaluate((x) => window.__ff.cellPoint(x), c);
  await page.mouse.click(rp!.x, rp!.y, { button: 'right' });
  expect([...(await level(page)).marks].sort((x, y) => x - y)).toEqual([a!, c].sort((x, y) => x - y));
  // The X marks are saved with the board.
  await page.waitForTimeout(800);
  await page.reload();
  await pastHome(page);
  expect([...(await level(page)).marks].sort((x, y) => x - y)).toEqual([a!, c].sort((x, y) => x - y));
  // Reset clears the player's own X marks too.
  await page.getByRole('button', { name: 'Reset' }).click();
  expect((await level(page)).marks).toEqual([]);
});

test('a hint lifts a wrong firefly and leaves a hint X on its tile', async ({ page }) => {
  await open(page);
  const l = await level(page);
  const wrong = l.paths.find((p) => !l.answer.includes(p))!;
  await tapCell(page, wrong);
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect.poll(async () => (await level(page)).crossed).toEqual([wrong]);
  expect((await level(page)).placed).toEqual([]);
  // Tapping that X says why.
  await tapCell(page, wrong);
  await expect(page.locator('.ff-status-title')).toHaveText('No firefly on this tile');
});

test('a reload resumes the exact board', async ({ page }) => {
  await open(page);
  const [a] = await answerCells(page);
  await tapCell(page, a!);
  const before = await level(page);
  expect(before.placed).toEqual([a]);
  await page.waitForTimeout(500); // saves are batched (300 ms)
  await page.reload();
  await expect(page.locator('.ff-home-go')).toContainText('Back to garden 1');
  // A save while home is open (here the batched one after launch) keeps the board waiting.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.ff-home-go')).toContainText('Back to garden 1');
  await pastHome(page);
  const after = await level(page);
  expect(after.id).toBe(before.id);
  expect(after.placed).toEqual(before.placed);
});

// No garden in this build is non-square (the Rose Bed and the reserve), so the board never turns
// (rot90 is covered by the unit tests of the display mapping). This holds the board, undo and clock
// through landscape and a fold, and says so if a non-square garden ever ships.
test('landscape and a fold mid-level keep the board, the undo stack and the clock', async ({ page }) => {
  await open(page);
  const cells = await answerCells(page);
  await tapCell(page, cells[0]!);
  await tapCell(page, cells[1]!);
  const before = await level(page);
  for (const size of [{ width: 844, height: 390 }, { width: 470, height: 670 }, { width: 626, height: 890 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(150);
    const now = await level(page);
    expect(now.id).toBe(before.id);
    expect(now.transform).toBe('identity');
    expect(now.placed.sort()).toEqual([...before.placed].sort());
    expect(now.canUndo).toBe(true);
    expect(now.seconds).toBeGreaterThanOrEqual(before.seconds);
    // Every placed firefly is still on screen and tappable.
    for (const c of now.placed) expect(await page.evaluate((cell) => window.__ff.cellPoint(cell), c)).not.toBeNull();
  }
  await page.getByRole('button', { name: 'Undo' }).click();
  expect((await level(page)).placed).toHaveLength(before.placed.length - 1);
});

test('the keyboard plays: arrows move the ring, space places a firefly, X marks a tile, Z undoes, H asks for a hint', async ({ page }) => {
  await open(page);
  const board = page.locator('.ff-board');
  for (let i = 0; i < 12 && !(await board.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(board).toBeFocused();
  const l = await level(page);
  expect(l.focus).not.toBeNull();
  // Steer to the first answer tile with the arrows, as drawn on screen.
  const target = l.answer[0]!;
  const [tr, tc] = displayCell(l.transform, l.w, l.h, target);
  for (let step = 0; step < 4 * (l.w + l.h); step++) {
    const f = (await level(page)).focus!;
    if (f === target) break;
    const [fr, fc] = displayCell(l.transform, l.w, l.h, f);
    await page.keyboard.press(fr < tr ? 'ArrowDown' : fr > tr ? 'ArrowUp' : fc < tc ? 'ArrowRight' : 'ArrowLeft');
  }
  expect((await level(page)).focus).toBe(target);
  await expect(page.locator('.ff-app > .ff-sr')).toContainText(`Row ${tr + 1}, column ${tc + 1}`);
  await page.keyboard.press('Space');
  expect((await level(page)).placed).toEqual([target]);
  await expect(page.locator('.ff-app > .ff-sr')).toContainText('firefly');
  await page.keyboard.press('z');
  expect((await level(page)).placed).toEqual([]);
  await page.keyboard.press('Space');
  await page.keyboard.press('Control+Shift+z'); // redo chord: not an undo
  expect((await level(page)).placed).toEqual([target]);
  // X marks the focused tile with the player's own X (a firefly there goes home); X again clears it.
  await page.keyboard.press('x');
  expect(await level(page)).toMatchObject({ placed: [], marks: [target] });
  await expect(page.locator('.ff-app > .ff-sr')).toContainText('marked with an X');
  await page.keyboard.press('x');
  expect(await level(page)).toMatchObject({ placed: [], marks: [] });
  await page.keyboard.press('Space');
  expect((await level(page)).placed).toEqual([target]);
  // H asks for a hint: one key, no sheet while free hints last.
  await page.keyboard.press('h');
  await expect.poll(async () => (await level(page)).hints).toBe(1);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('sound: silent while the tab is hidden, and the setting holds across a reload', async ({ page }) => {
  await open(page);
  await tapCell(page, (await level(page)).answer[0]!);
  await expect.poll(async () => (await page.evaluate(() => window.__ff.audio())).context).toBe('running');
  const setHidden = (hidden: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  await expect.poll(async () => (await page.evaluate(() => window.__ff.audio())).context).toBe('suspended');
  await setHidden(false);
  await expect.poll(async () => (await page.evaluate(() => window.__ff.audio())).context).toBe('running');

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radiogroup', { name: 'Sound' }).getByRole('radio', { name: 'Off' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  expect((await page.evaluate(() => window.__ff.audio())).reasons).toEqual(['setting']);
  await page.waitForTimeout(500);
  await page.reload();
  await pastHome(page);
  expect((await page.evaluate(() => window.__ff.audio())).reasons).toContain('setting');
});

for (const size of [{ width: 320, height: 640 }, { width: 360, height: 740 }]) {
  test(`the status card keeps one height for every message at ${size.width} px`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page);
    const measure = () => page.evaluate(() => {
      const card = document.querySelector<HTMLElement>('.ff-status')!;
      const board = document.querySelector<HTMLElement>('.ff-board')!;
      const overflow = [...card.querySelectorAll<HTMLElement>('.ff-status-title, .ff-status-sub')]
        .some((el) => el.scrollHeight > el.clientHeight + 1);
      return { card: card.getBoundingClientRect().height, board: board.getBoundingClientRect().height, overflow };
    });
    const base = await measure();
    // The control row fits the screen too (Hint with its cost is the widest button).
    const offscreen = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.ff-controls button')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > window.innerWidth || el.scrollWidth > el.clientWidth + 1; })
      .map((el) => el.textContent));
    expect(offscreen, 'control buttons running off screen or clipping their label').toEqual([]);
    const samples = everyStatus();
    expect(samples.length).toBeGreaterThan(30);
    for (const s of samples) {
      await page.evaluate((st) => window.__ff.setStatus(st), s);
      const m = await measure();
      expect.soft(m.card, `card height for "${s.title}"`).toBe(base.card);
      expect.soft(m.board, `board height for "${s.title}"`).toBe(base.board);
      expect.soft(m.overflow, `text clipped for "${s.title}" / "${s.sub}"`).toBe(false);
    }
  });
}

test('a still board stops drawing frames (reduced motion as the low-power mode), and a move wakes it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page);
  const frames = () => page.evaluate(() => window.__ff.frames().count);
  await page.waitForTimeout(500);
  const idle = await frames();
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(idle);
  await tapCell(page, (await level(page)).answer[0]!);
  await expect.poll(frames).toBeGreaterThan(idle);
  const settled = await frames();
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(settled);
  await ctx.close();
});

/** Solve every garden of chapter 1 but its last through the hooks, then open that last one. */
async function toChapterEnd(page: Page): Promise<{ last: string; next: string }> {
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const ch1 = chapters[0]!;
  const last = ch1[ch1.length - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: ch1.slice(0, -1), id: last });
  return { last, next: chapters[1]![0]! };
}

test('finishing a chapter: Finish chapter, the card over the island with its bonus, then Start chapter 2', async ({ page }) => {
  await open(page);
  const { last, next } = await toChapterEnd(page);
  await expect.poll(async () => (await level(page)).id).toBe(last);
  const coins = (await page.evaluate(() => window.__ff.wallet())).coins;
  await solveByTaps(page);
  const nextButton = page.locator('.ff-complete-next');
  await expect(nextButton).toHaveText(/Finish chapter/);
  await expect(nextButton).toBeFocused();
  // Every garden of the chapter without a hint (the skipped ones were recorded so): the leaf and the clean-chapter bonus too.
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(coins + payOf(last) + economy.leaf! + economy.chapterBonus! + economy.cleanChapter!);
  await nextButton.click();
  // Tap 1: the island opens and the chapter card settles over it.
  const card = page.locator('.ff-chapter-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Chapter 1 complete');
  await expect(card).toContainText(`+${PLAYER_CONFIG.economy.chapterBonus} chapter bonus`);
  await expect(card.locator('.ff-chapter-clean')).toHaveText(`+${economy.cleanChapter} for no hints at all`);
  await expect(page.locator('.ff-island')).toBeVisible();
  // Only the card acts: the island behind it (Continue, Settings) is inert through both moves, the card is not.
  expect(await page.locator('.ff-island').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  expect(await card.evaluate((el) => el.closest('[inert]') != null)).toBe(false);
  // The chapter's own stone is lit, and its flight is held for Start.
  await expect(page.locator('.ff-island-stone-item').nth(0)).toHaveAttribute('data-state', 'lit');
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
  const go = page.locator('.ff-chapter-go');
  await expect(go).toHaveText(/Start chapter 2/);
  await expect(go).toBeFocused();
  // The optional double: a cancelled ad pays nothing and leaves the offer; a finished one pays the bonus again.
  const bonus = PLAYER_CONFIG.economy.chapterBonus!;
  const double = page.locator('.ff-chapter-double');
  const withBonus = (await page.evaluate(() => window.__ff.wallet())).coins;
  await page.evaluate(() => window.__ff.platform.queueRewarded('cancel', 'complete'));
  await double.focus();
  await page.keyboard.press('Enter');
  await expect(double).toBeEnabled();
  await expect(double).toBeFocused(); // a keyboard player is back on the offer after a cancel
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(withBonus);
  await double.click();
  await expect(card).toContainText(`+${bonus * 2} chapter bonus`);
  await expect(double).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(withBonus + bonus);
  await expect(go).toBeFocused();
  // Tap 2: one firefly flies stone to stone, then chapter 2's first garden opens.
  await go.click();
  // The chapter's tenth garden offered its doubler too, passed by on Finish chapter; the card's was taken (once, retry and all).
  expect((await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'offer').map((e) => `${e.kind}:${e.choice}`))
    .toEqual(['garden-doubler:decline', 'chapter-doubler:watch']);
  await expect(page.locator('.ff-island-flier')).toHaveCount(1);
  await expect.poll(async () => (await level(page))?.id, { timeout: 10_000 }).toBe(next);
  await expect(page.locator('.ff-island')).toBeHidden();
  // The flight is seen: after a reload the home screen's button opens the new garden, never the flight again.
  await page.reload();
  await pastHome(page);
  expect((await level(page)).id).toBe(next);
  await expect(page.locator('.ff-island')).toBeHidden();
});

test('a reload on the chapter card: the island plays the flight once as it opens, then Continue starts the chapter', async ({ page }) => {
  await open(page);
  const { next } = await toChapterEnd(page);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  await expect(page.locator('.ff-chapter-card')).toBeVisible();
  await page.reload();
  await expect(page.locator('.ff-home-news')).toHaveText('Chapter 1 is glowing');
  await expect(page.locator('.ff-island-flier')).toHaveCount(1);
  await expect(page.locator('.ff-home-go')).toContainText('Start chapter 2');
  await expect(page.locator('.ff-island-stone-item[data-state="lit"]')).toHaveCount(1);
  // The first look around collapses the card: the news goes for this visit, and the island stays put (B0).
  const stone = await page.locator('.ff-island-stone').first().boundingBox();
  await page.locator('.ff-home-go').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-card', 'collapsed');
  await expect(page.locator('.ff-home-news')).toBeHidden();
  await page.keyboard.press('Home');
  await expect.poll(async () => Math.round((await page.locator('.ff-island-stone').first().boundingBox())!.y)).toBe(Math.round(stone!.y));
  // Seen once: next time the island opens still and Continue carries on into the new chapter.
  await page.reload();
  await expect(page.locator('.ff-home-go')).toContainText('Light garden 1');
  await page.waitForTimeout(800);
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
  await pastHome(page);
  expect((await level(page)).id).toBe(next);
  await expect(page.locator('.ff-island')).toBeHidden();
});

test('opening lines: the first garden teaches the goal, a chapter\'s first garden says what it brings', async ({ page }) => {
  await open(page);
  await expect(page.locator('.ff-status-title')).toHaveText('Light up every dark path');
  await tapCell(page, (await level(page)).answer[0]!);
  await expect(page.locator('.ff-status-title')).not.toHaveText('Light up every dark path');
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((id) => window.__ff.openLevel(id), chapters[1]![0]!);
  await expect(page.locator('.ff-status-title')).toHaveText(/^New: /);
});

test('a garden left unfinished is marked waiting in the chapter list, which takes the card\'s place, and is back on a reload', async ({ page }) => {
  await open(page);
  await tapCell(page, (await level(page)).answer[0]!);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  // The chapter list opens as a sheet in the card's place on a phone (B9), not stacked under it.
  const list = page.locator('.ff-island-list-btn'), sheet = page.locator('.ff-island-chapters'), card = page.locator('.ff-home-card');
  const cardBox = (await card.boundingBox())!;
  await list.click();
  await expect(list).toHaveAttribute('aria-expanded', 'true');
  await expect(card).toBeHidden();
  expect(Math.round((await sheet.boundingBox())!.y)).toBe(Math.round(cardBox.y));
  await expect(page.locator('.ff-island-chapters-name')).toHaveText('The Rose Bed');
  // Focus goes into the sheet, since the card's button is covered.
  await expect(page.locator('.ff-island-chapters-close')).toBeFocused();
  await expect(page.locator('.ff-island-chapter[data-waiting="true"]')).toBeVisible();
  await expect(page.locator('.ff-island-chapter[data-waiting="true"]')).toContainText('a garden is waiting');
  // Escape brings the card back, and so does Close.
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(card).toBeVisible();
  await expect(list).toBeFocused();
  await list.click();
  await page.locator('.ff-island-chapters-close').click();
  await expect(sheet).toBeHidden();
  await expect(list).toBeFocused();
  await page.reload();
  // No greeting (B2): nothing new to say, so no news line.
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  await expect(page.locator('.ff-home-news')).toBeHidden();
  // The parked board comes back as it was left.
  await pastHome(page);
  expect((await level(page)).placed).toHaveLength(1);
});

test('the build\'s last chapter ends on the ending card, then the finished island, where today\'s garden is the main button', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const all = chapters.flat();
  const last = all[all.length - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: all.slice(0, -1), id: last });
  await expect.poll(async () => (await level(page)).id).toBe(last);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  const card = page.locator('.ff-chapter-card');
  await expect(card).toContainText('Every garden is glowing');
  await expect(card).toContainText('Thank you for playing');
  // The card hides the home card while it is up (B10).
  await expect(page.locator('.ff-home-card')).toBeHidden();
  await page.locator('.ff-chapter-go').click();
  await expect(card).toBeHidden();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(page.locator('.ff-home-card')).toBeVisible();
  // Past a requested flight's start: none plays, there is no next stone.
  await page.waitForTimeout(400);
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
  // At rest (B4): today's garden is the main button, and has focus; no second daily button.
  const go = page.locator('.ff-home-go');
  await expect(page.locator('.ff-home-news')).toHaveText('Every garden glows');
  await expect(go).toBeEnabled();
  await expect(go).toContainText("Today's garden");
  await expect(go).toBeFocused();
  await expect(page.locator('.ff-home-daily')).toBeHidden();
  // The home is on the last island (the Mushroom Glade): its five stones, all lit.
  await expect(page.locator('.ff-home-title')).toHaveText('The Mushroom Glade');
  await expect(page.locator('.ff-island-stone-item[data-state="lit"]')).toHaveCount(5);
  // Today's garden from the main button; solved, the button waits for tomorrow and focus goes to Settings.
  await go.click();
  await expect.poll(async () => (await level(page)).id).toBe(dailyOn('2026-12-11'));
  await solveByTaps(page);
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-map').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(go).toBeDisabled();
  await expect(go).toContainText('A new garden tomorrow');
  await expect(page.locator('.ff-island-gear')).toBeFocused();
});

/**
 * Finish the last garden of chapter `index` (0-based; every earlier garden marked solved), then
 * press the card's Build the bridge: the world flight plays and the home opens afresh on `island`,
 * its first stone the next chapter, and a reload opens there again with nothing flying.
 */
async function buildTheBridge(page: Page, index: number, island: string, bridgeWords: string): Promise<string[][]> {
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const done = chapters[index]!, last = done[done.length - 1]!;
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: [...chapters.slice(0, index).flat(), ...done.slice(0, -1)], id: last });
  await expect.poll(async () => (await level(page)).id).toBe(last);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  const card = page.locator('.ff-chapter-card');
  await expect(card).toContainText(`Chapter ${index + 1} complete`);
  await expect(card).toContainText(bridgeWords);
  const go = page.locator('.ff-chapter-go');
  await expect(go).toHaveText(/Build the bridge/);
  const home = page.locator('.ff-home');
  await go.click();
  await expect(home).toHaveAttribute('data-world-flight', 'flying');
  // The fireflies land and the home opens afresh on the next island, its first stone the chapter in play.
  await expect(page.locator('.ff-home-title')).toHaveText(island, { timeout: 10_000 });
  await expect(page.locator('.ff-island-stone')).toHaveCount(5);
  const next = chapters[index + 1]!;
  await expect(page.locator('.ff-island-stone').first()).toHaveAccessibleName(`Chapter ${index + 2}: 0 of ${next.length} · you are here`);
  await expect(page.locator('.ff-home-go')).toContainText(`Chapter ${index + 2}`);
  await expect(page.locator('.ff-home-go')).toBeFocused();
  expect(await home.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  // Seen once: a reload opens on the new island, and nothing flies.
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText(island);
  await page.waitForTimeout(600);
  await expect(home).not.toHaveAttribute('data-world-flight', /.*/);
  // Until one of its gardens glows, the card's news is the new island.
  await expect(page.locator('.ff-home-news')).toHaveText('A new island!');
  return chapters;
}

test('finishing the Rose Bed: Build the bridge plays the world flight, the home opens on the Orchard, and Continue opens chapter 6', async ({ page }) => {
  await open(page);
  // Before the flight, the home is on the Rose Bed.
  const chapters = await buildTheBridge(page, 4, 'The Orchard', 'bridge to the Orchard');
  await pastHome(page);
  expect((await level(page)).id).toBe(chapters[5]![0]);
});

test('a save that finished the Rose Bed before world flights were saved plays the flight once, as the home opens', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters.slice(0, 5).flat());
  await page.reload();
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-world-flight', 'flying');
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard', { timeout: 10_000 });
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  await page.waitForTimeout(600);
  await expect(home).not.toHaveAttribute('data-world-flight', /.*/);
});

test('under reduced motion an old save\'s world flight cuts straight to the Orchard', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters.slice(0, 5).flat());
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard', { timeout: 1500 });
  await expect(page.locator('.ff-island-stone')).toHaveCount(5);
  await expect(page.locator('.ff-home')).not.toHaveAttribute('data-world-flight', /.*/);
  // Seen once is seen: a reload opens on the Orchard with no flight.
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  await expect(page.locator('.ff-home')).not.toHaveAttribute('data-world-flight', /.*/);
  await ctx.close();
});

test('an old save opened on a new day: the welcome gift shows once the world flight has landed', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0));
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters.slice(0, 5).flat());
  await page.waitForTimeout(400); // the validated save is written back
  await page.clock.setFixedTime(new Date(2026, 11, 12, 10, 0));
  await page.reload();
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard', { timeout: 1500 });
  // The landing's re-show would have hidden a chip shown before the flight.
  await expect(page.locator('.ff-home-gift')).toBeVisible();
  await expect(page.locator('.ff-home-gift')).toHaveText(`+${economy.welcome} from the fireflies`);
  await ctx.close();
});

test('a shaped garden plays like any other: solved by taps, a hint never crosses the open sky, and the intro line keeps the card\'s height', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const height = () => page.locator('.ff-status').evaluate((el) => el.getBoundingClientRect().height);
  const plain = await height();
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const first = chapters[5]![0]!;
  await page.evaluate((id) => window.__ff.openLevel(id), first);
  await expect.poll(async () => (await level(page)).id).toBe(first);
  await page.evaluate(() => document.fonts.ready);
  // The Orchard's first garden opens with its teaching line, in the same card.
  expect(await height()).toBe(plain);
  // It has cells that are not garden: a tap in the open sky there places nothing and marks nothing.
  const voids = await page.evaluate(() => window.__ff.voids());
  expect(voids.length).toBeGreaterThan(0);
  const sky = voids[Math.floor(voids.length / 2)]!;
  expect((await level(page)).paths).not.toContain(sky);
  await tapCell(page, sky);
  await tapCell(page, sky);
  const tapped = (await level(page))!;
  expect([tapped.placed, tapped.marks, tapped.canUndo]).toEqual([[], [], false]);
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect.poll(async () => (await level(page)).hints).toBe(1);
  const after = await level(page);
  expect(after.crossed.some((c) => voids.includes(c))).toBe(false);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete-next')).toBeVisible();
});

test('the mushroom: its first garden glows on the four side tiles only, keeps the card\'s height, and solves by taps; elsewhere a hint that names one lights its glow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const height = () => page.locator('.ff-status').evaluate((el) => el.getBoundingClientRect().height);
  const plain = await height();
  const areas = await page.evaluate(() => window.__ff.areas());
  const glade = (await page.evaluate(() => window.__ff.chapters()))[areas.indexOf('Mushroom Glade')]!;
  const lesson = glade[0]!;
  await page.evaluate((id) => window.__ff.openLevel(id), lesson);
  await expect.poll(async () => (await level(page)).id).toBe(lesson);
  await page.evaluate(() => document.fonts.ready);
  // It opens on the mushroom's teaching line, in the same card.
  await expect(page.locator('.ff-status-title')).toHaveText('New: mushrooms');
  expect(await height()).toBe(plain);
  // Every mushroom glows, on itself and its four side tiles (those that are garden), never a diagonal.
  const l = await level(page);
  const garden = new Set([...l.paths, ...l.locked]);
  const mushrooms = mushroomsOf(lesson);
  expect(mushrooms.length).toBeGreaterThan(0);
  // Neighbours by (rows, columns) step that are garden, never wrapping round a row's end.
  const across = (m: number, dc: number) => (m % l.w) + dc >= 0 && (m % l.w) + dc < l.w;
  const near = (m: number, steps: [number, number][]) => steps.filter(([, dc]) => across(m, dc)).map(([dr, dc]) => m + dr * l.w + dc).filter((c) => garden.has(c));
  const sides = (m: number) => near(m, [[-1, 0], [1, 0], [0, -1], [0, 1]]);
  // As the board draws it: a mushroom glows with each garden side tile it has.
  const expected = [...new Set(mushrooms.flatMap((m) => (sides(m).length ? [m, ...sides(m)] : [])))].sort((a, b) => a - b);
  expect(l.glowing).toEqual(expected);
  const diagonals = mushrooms.flatMap((m) => near(m, [[-1, -1], [-1, 1], [1, -1], [1, 1]])).filter((c) => !expected.includes(c));
  expect(diagonals.length, 'the lesson garden has a diagonal tile that must stay dark').toBeGreaterThan(0);
  // A tap on a mushroom is not a move.
  await tapCell(page, mushrooms[0]!);
  expect((await level(page)).canUndo).toBe(false);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete-next')).toBeVisible();
  // A solved garden has nothing left to teach: the glow goes.
  await expect.poll(async () => (await level(page)).glowing).toEqual([]);

  // On chapter 11's other gardens nothing glows until a hint's reason names a mushroom.
  let named = false;
  for (const id of glade.slice(1)) {
    await page.evaluate((i) => window.__ff.openLevel(i), id);
    await expect.poll(async () => (await level(page)).id).toBe(id);
    expect((await level(page)).glowing).toEqual([]);
    await page.getByRole('button', { name: /^Hint/ }).click();
    await expect.poll(async () => (await level(page)).hints).toBe(1);
    const words = `${await page.locator('.ff-status-title').textContent()} ${await page.locator('.ff-status-sub').textContent()}`;
    if (!/mushroom/i.test(words)) continue;
    expect(await height()).toBe(plain);
    const glowing = (await level(page)).glowing;
    expect(glowing.some((c) => mushroomsOf(id).includes(c)), `a hint saying "${words}" lights its mushroom`).toBe(true);
    named = true;
    break;
  }
  expect(named, 'some garden of chapter 11 opens on a hint that names a mushroom').toBe(true);
});

test('every voice makes a sound and none clips (rendered offline)', async ({ page }) => {
  await open(page);
  const voices = await page.evaluate(() => window.__ff.voices());
  expect(Object.keys(voices)).toHaveLength(10);
  for (const [name, v] of Object.entries(voices)) {
    expect(v.rms, `${name} is silent`).toBeGreaterThan(0.001);
    expect(v.peak, `${name} clips`).toBeLessThan(0.9);
  }
});

test('a scripted play-through logs an event stream that matches the play', async ({ page }) => {
  await open(page);
  const first = await level(page);
  // Place, undo it, place it again, then the rest: one undo, every answer cell placed.
  await tapCell(page, first.answer[0]!);
  await page.getByRole('button', { name: 'Undo' }).click();
  for (const c of first.answer) await tapCell(page, c);
  await expect.poll(async () => (await level(page)).solved).toBe(true);
  const nextButton = page.locator('.ff-complete-next');
  await expect(nextButton).toBeFocused();
  await nextButton.click();
  await expect.poll(async () => (await level(page)).id).not.toBe(first.id);
  const second = await level(page);
  // Leave the second garden for the garden home after one move: a quit.
  await tapCell(page, second.answer[0]!);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();

  const events = await page.evaluate(() => window.__ff.events());
  // Every stored event is a valid schema event.
  for (const e of events) expect(validateEvent(e), JSON.stringify(e)).toEqual([]);
  const of = (type: string) => events.filter((e) => e.type === type);
  expect(of('session_start')).toHaveLength(1);
  expect(of('level_start').map((e) => [e.level, e.reason, e.attempt])).toEqual([[first.id, 'main', 1], [second.id, 'main', 1]]);
  const [solved, quit] = of('level_end');
  expect(solved).toMatchObject({ level: first.id, reason: 'main', attempt: 1, outcome: 'solved', undos: 1, restarts: 0, hints: 0 });
  expect(solved!.placements).toBe(first.answer.length + 1);
  expect(quit).toMatchObject({ level: second.id, outcome: 'quit', placements: 1, undos: 0, hints: 0 });
  expect(of('continue')).toEqual([expect.objectContaining({ level: first.id, choice: 'next' })]);
  expect(of('coins').map((e) => e.why)).toEqual(['start', 'solve', 'leaf']);
});

test('small delights change nothing: the moon follows the chapter, a bush tap is not a move', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const warmth = () => page.evaluate(() => (document.querySelector('.ff-sky .ff-moon') as SVGElement).style.getPropertyValue('--ff-moon-warm'));
  await page.evaluate((id) => window.__ff.openLevel(id), chapters[0]![0]!);
  await expect.poll(warmth).toBe('0.00');
  await page.evaluate((id) => window.__ff.openLevel(id), chapters[0]!.at(-1)!);
  await expect.poll(warmth).toBe('1.00');
  // A bush: a cell outside the answer that a tap doesn't place a firefly on.
  const l = await level(page);
  const events = (await page.evaluate(() => window.__ff.events())).length;
  let tapped = false;
  for (let c = 0; c < l.w * l.h && !tapped; c++) {
    if (l.answer.includes(c)) continue;
    await tapCell(page, c);
    if ((await level(page)).placed.length > 0) { await tapCell(page, c); continue; }
    tapped = true;
  }
  expect(tapped).toBe(true);
  expect((await level(page)).placed).toEqual([]);
  // Only a placement and its removal while searching may have been logged: never by the bush itself.
  const after = await page.evaluate(() => window.__ff.events());
  expect(after.slice(events).every((e) => e.type !== 'level_end')).toBe(true);
});

test('a garden code carries the garden to another device, after a yes; a bad code changes nothing', async ({ browser }) => {
  // Device A: four gardens grown, a board in progress.
  const a = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const pa = await a.newPage();
  await open(pa);
  const ids = (await pa.evaluate(() => window.__ff.chapters()))[0]!.slice(0, 4);
  await pa.evaluate((list) => window.__ff.markSolved(list), ids);
  await pa.getByRole('button', { name: 'Settings' }).click();
  await pa.getByRole('button', { name: 'Copy my garden code' }).click();
  await expect(pa.getByRole('button', { name: /^Copied/ })).toBeVisible();
  const code = await pa.evaluate(() => navigator.clipboard.readText());
  expect(code).toMatch(/^FG1\./);
  // A refused clipboard (a portal's frame) shows the code to copy by hand instead.
  await pa.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
  await pa.getByRole('button', { name: /^Copied/ }).click();
  await expect(pa.getByRole('textbox', { name: 'Your garden code' })).toHaveValue(code);
  const installA = (await pa.evaluate(() => window.__ff.events()))[0]!.install;
  await a.close();

  // Device B: a new player.
  const b = await browser.newContext();
  const pb = await b.newPage();
  await open(pb);
  const installB = (await pb.evaluate(() => window.__ff.events()))[0]!.install;
  const solvedB = () => pb.evaluate(() => window.__ff.chapters()[0]!.filter((id) => window.__ff.isSolved(id)).length);
  expect(await solvedB()).toBe(0);
  await pb.getByRole('button', { name: 'Settings' }).click();
  await pb.getByRole('button', { name: 'Enter a garden code' }).click();
  const input = pb.getByRole('textbox', { name: 'Garden code' });
  // A cut-off code is caught and nothing changes.
  await input.fill(code.slice(0, -20));
  await pb.getByRole('button', { name: 'Open this garden' }).click();
  await expect(pb.getByRole('dialog').getByRole('status')).toHaveText(/missing or changed/);
  // The whole code, wrapped across lines as a chat app might: asks first, then replaces.
  await input.fill(code.match(/.{1,50}/g)!.join('\n'));
  await pb.getByRole('button', { name: 'Open this garden' }).click();
  await expect(pb.getByText(/The code holds 4 gardens grown/)).toBeVisible();
  await pb.getByRole('button', { name: 'Keep my garden' }).click();
  expect(await solvedB()).toBe(0);
  await pb.getByRole('button', { name: 'Open this garden' }).click();
  // Storage that refuses the new garden: nothing reloads, the garden here is unchanged, and it says so.
  await pb.evaluate(() => {
    const real = Storage.prototype.setItem;
    (window as unknown as { realSetItem: typeof real }).realSetItem = real;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.endsWith(':progress')) throw new DOMException('full', 'QuotaExceededError');
      real.call(this, k, v);
    };
  });
  await pb.getByRole('button', { name: 'Replace my garden' }).click();
  await expect(pb.getByRole('dialog').getByRole('status')).toHaveText(/couldn't save the new garden/);
  expect(await solvedB()).toBe(0);
  await pb.evaluate(() => { Storage.prototype.setItem = (window as unknown as { realSetItem: Storage['setItem'] }).realSetItem; });
  await Promise.all([pb.waitForEvent('load'), pb.getByRole('button', { name: 'Replace my garden' }).click()]);
  await pb.waitForFunction(() => document.querySelector('.ff-home:not([hidden])') != null);
  await expect.poll(solvedB).toBe(4);
  // The garden moved; the device's analytics id did not.
  const after = await pb.evaluate(() => window.__ff.events());
  expect(after.every((e) => e.install === installB)).toBe(true);
  expect(installB).not.toBe(installA);
  // The garden it replaced waits in the backup slot.
  const backup = await pb.evaluate(() => localStorage.getItem('firefly-garden:progress-backup'));
  expect(JSON.parse(backup!).install).toBe(installB);
  await b.close();
});

test('the journal\'s tabs stay inside the book on a small phone: the page\'s tab in view, the first one a scroll away', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const glade = (await page.evaluate(() => window.__ff.areas())).indexOf('Mushroom Glade');
  await page.evaluate((ids) => window.__ff.markSolved(ids), [...chapters.slice(0, glade).flat(), chapters[glade]![0]!]);
  await page.reload();
  await page.locator('.ff-home').getByRole('button', { name: 'Garden journal' }).click();
  const journal = page.getByRole('dialog', { name: 'Garden journal' });
  const current = journal.locator('.ff-journal-tab[aria-current="page"]');
  await expect(current).toHaveText(String(glade + 1));
  const inside = async (tab: typeof current) => {
    const [t, b] = await Promise.all([tab.boundingBox(), journal.locator('.ff-journal').boundingBox()]);
    return t!.x >= b!.x - 0.5 && t!.x + t!.width <= b!.x + b!.width + 0.5;
  };
  expect(await inside(current)).toBe(true);
  // The first chapter's tab, far off to the left, scrolls into reach and opens its page.
  const first = journal.getByRole('button', { name: /^Chapter 1,/ });
  await first.click();
  await expect(first).toHaveAttribute('aria-current', 'page');
  expect(await inside(first)).toBe(true);
});

test('the garden journal: a page per chapter with its seal and pressed gardens, opened from the island home', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), [...chapters[0]!, ...chapters[1]!.slice(0, 3)]);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.ff-home:not([hidden])') != null);
  const book = page.locator('.ff-home').getByRole('button', { name: 'Garden journal' });
  await book.click();
  const journal = page.getByRole('dialog', { name: 'Garden journal' });
  await expect(journal).toBeVisible();
  expect(await page.locator('.ff-home').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  // It opens on the chapter in play: chapter 2, three gardens grown, its seal not stamped yet.
  await expect(journal.getByRole('button', { name: /^Chapter 2,/ })).toHaveAttribute('aria-current', 'page');
  await expect(journal).toContainText('3 of 10');
  await expect(journal.locator('.ff-journal-sketch')).toHaveCount(3);
  await expect(journal.getByRole('img', { name: 'The seal, not stamped yet' })).toBeVisible();
  await expect(journal.getByRole('button', { name: 'Chapter 3, still dark' })).toBeDisabled();
  // Every garden carries its difficulty.
  await expect(journal.getByRole('listitem').first()).toHaveAccessibleName(/^Garden 1, (Easy|Medium|Hard|Expert), grown$/);
  // Back a page: chapter 1 is done, sealed, every garden pressed.
  await journal.getByRole('button', { name: 'Previous chapter' }).click();
  await expect(journal.getByRole('button', { name: /^Chapter 1,/ })).toHaveAttribute('aria-current', 'page');
  await expect(journal.getByRole('img', { name: "Chapter 1's seal" })).toBeVisible();
  await expect(journal.locator('.ff-journal-sketch')).toHaveCount(chapters[0]!.length);
  await expect(journal.getByRole('button', { name: 'Next chapter' })).toBeFocused();
  // Escape closes it even after a tap on the page's text dropped focus, the island takes taps again
  // and focus goes back to the book.
  await journal.locator('.ff-journal-line').click();
  await page.keyboard.press('Escape');
  await expect(journal).toBeHidden();
  expect(await page.locator('.ff-home').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await expect(book).toBeFocused();
  // Tab stays inside the journal and never lands on a dark chapter's tab.
  await book.click();
  for (let k = 0; k < 8; k++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('.ff-journal-layer') != null)).toBe(true);
    expect(await page.evaluate(() => (document.activeElement as HTMLButtonElement | null)?.disabled ?? false)).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(journal).toBeHidden();
});

test('finishing the Orchard: Build the bridge flies on to the Mushroom Glade, and Continue opens chapter 11, which teaches the mushroom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const glade = (await page.evaluate(() => window.__ff.areas())).indexOf('Mushroom Glade');
  const chapters = await buildTheBridge(page, glade - 1, 'The Mushroom Glade', 'bridge to the Mushroom Glade');
  // Nothing to plant on the Glade yet (its slice C).
  await expect(page.locator('.ff-island-spot-item')).toHaveCount(0);
  await pastHome(page);
  expect((await level(page)).id).toBe(chapters[glade]![0]);
  // Its first garden opens on the mushroom's teaching line, in the status card's own height.
  await expect(page.locator('.ff-status-title')).toHaveText('New: mushrooms');
  await expect(page.locator('.ff-status-sub')).toContainText('four side tiles');
});

test('the island shows its chapters on a small phone: a stone each, lit up to the chapter in play, the list whole', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const last = (await page.evaluate(() => window.__ff.areas())).lastIndexOf('Orchard');
  // Every chapter before it finished, a few gardens into it.
  await page.evaluate((ids) => window.__ff.markSolved(ids), [...chapters.slice(0, last).flat(), ...chapters[last]!.slice(0, 3)]);
  await page.reload();
  await expect(page.locator('.ff-island')).toBeVisible();
  // Already into the Orchard's chapters: the home opens there, with no world flight to wait for.
  await expect(page.locator('.ff-home')).not.toHaveAttribute('data-world-flight', /.*/);
  // The home is on the Orchard, with a stone for each of its five chapters.
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  const states = await page.locator('.ff-island-stone-item').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.state));
  expect(states).toEqual([...Array<string>(4).fill('lit'), 'current']);
  await expect(page.locator('.ff-island-stone').nth(4)).toHaveAccessibleName(`Chapter ${last + 1}: 3 of ${chapters[last]!.length} · you are here`);
  // Each lantern's window shows its chapter's number across the game, as its label does.
  await expect(page.locator('.ff-island-stone-n')).toHaveText(Array.from({ length: 5 }, (_, k) => String(last - 3 + k)));
  // The list sheet holds every chapter on screen, above the buttons.
  await page.locator('.ff-island-list-btn').click();
  await expect(page.locator('.ff-island-chapter')).toHaveCount(5);
  const [sheet, actions] = await Promise.all(['.ff-island-chapters', '.ff-home-actions'].map((sel) => page.locator(sel).boundingBox()));
  expect(sheet!.y).toBeGreaterThanOrEqual(0);
  expect(sheet!.y + sheet!.height).toBeLessThanOrEqual(actions!.y);
  const scrolls = await page.locator('.ff-island-chapters').evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  expect(scrolls).toBe(false);
});

test('leaving an untouched board for the island is a peek: back to the same board and clock', async ({ page }) => {
  await open(page);
  const first = await level(page);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  const clock = (await level(page)).seconds;
  await expect(page.locator('.ff-home-news')).toBeHidden();
  await expect(page.locator('.ff-home-go')).toContainText('Back to garden 1');
  await expect(page.locator('.ff-home-go')).toBeFocused();
  // While the island is open the board is out of reach, the clock is paused, and a tap where the
  // play screen's moon sits never wakes the moon's easter egg.
  expect(await page.locator('.ff-top').evaluate((el) => el.closest('[inert]') != null)).toBe(true);
  const moon = await page.locator('.ff-sky .ff-moon').boundingBox();
  await page.mouse.click(moon!.x + moon!.width / 2, moon!.y + moon!.height / 2);
  await page.waitForTimeout(300);
  // Counted once, not polled: a sky flier would be gone again in a few seconds.
  expect(await page.locator('.ff-flier:not(.ff-island-flier)').count()).toBe(0);
  await page.locator('.ff-home-go').click();
  await expect(page.locator('.ff-island')).toBeHidden();
  const back = await level(page);
  expect(back.id).toBe(first.id);
  // The clock held still while the island was open (well over a second of it).
  expect(back.seconds - clock).toBeLessThan(1);
  await expect(page.locator('.ff-top .ff-gear[aria-label="Garden"]')).toBeFocused();
  // Not a quit: nothing was logged as an ending.
  const ends = (await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'level_end');
  expect(ends).toEqual([]);
});

test('the complete card\'s Garden button on a chapter\'s last garden: the flight plays as the island opens, and Continue starts the chapter', async ({ page }) => {
  await open(page);
  const { last, next } = await toChapterEnd(page);
  await expect.poll(async () => (await level(page)).id).toBe(last);
  await solveByTaps(page);
  await page.locator('.ff-complete-map').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await expect(page.locator('.ff-chapter-card')).toBeHidden();
  await expect(page.locator('.ff-home-go')).toContainText('Start chapter 2');
  await expect(page.locator('.ff-island-flier')).toHaveCount(1);
  const choices = (await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'continue').map((e) => e.choice);
  expect(choices).toEqual(['map']);
  // Continue mid-flight: the flight stops and chapter 2's first garden opens.
  await page.locator('.ff-home-go').click();
  await expect.poll(async () => (await level(page))?.id).toBe(next);
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
});

test('a resize during the chapter card keeps it: no flight starts, Start keeps focus', async ({ page }) => {
  await open(page);
  await toChapterEnd(page);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  const go = page.locator('.ff-chapter-go');
  await expect(go).toBeFocused();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  await expect(page.locator('.ff-chapter-card')).toBeVisible();
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
  expect(await page.locator('.ff-island').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  await expect(go).toBeFocused();
});

test('under reduced motion a chapter\'s end cuts: the card, then straight into the next garden', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page);
  const { next } = await toChapterEnd(page);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  await expect(page.locator('.ff-chapter-card')).toBeVisible();
  await page.locator('.ff-chapter-go').click();
  await expect.poll(async () => (await level(page))?.id).toBe(next);
  await expect(page.locator('.ff-island')).toBeHidden();
  expect(await page.locator('.ff-island-flier').count()).toBe(0);
  await ctx.close();
});

test('every garden shows its running number, its place in the chapter and its difficulty', async ({ page }) => {
  await open(page);
  // The first garden is chapter 1's gentlest: one leaf of four, its word read out with its place.
  const row = page.locator('.ff-progress-row');
  await expect(row.locator('.ff-sr')).toHaveText('Garden 1: chapter 1, garden 1 of 10');
  await expect(row.locator('[aria-hidden="true"]').first()).toHaveText('Chapter 1 · 1 of 10');
  await expect(row.locator('.ff-chapter-prefix')).toBeHidden(); // 390 px: the row has room for "1 of 10" only
  // The heading is the garden's running number across the whole path.
  await expect(page.locator('.ff-top .ff-title, .ff-title').first()).toHaveText('Garden 1');
  await expect(row.locator('.ff-difficulty-word')).toHaveText('Easy');
  await expect(row.locator('.ff-difficulty')).toHaveAttribute('data-leaves', '1');
  await expect(row.locator('.ff-leaf-on')).toHaveCount(1);
  // The build's hardest gardens read Expert, in red.
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((id) => window.__ff.openLevel(id), chapters[2]![9]!);
  await expect(row.locator('.ff-difficulty-word')).toHaveText('Expert');
  await expect(row.locator('.ff-leaf-on')).toHaveCount(4);
  // The row never runs under the coins, on the narrowest phones, with a big balance.
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 700 });
    await page.waitForTimeout(300);
    const fits = await page.evaluate(() => {
      document.querySelector('.ff-top .ff-coins span:last-child')!.textContent = '9999';
      const r = document.querySelector('.ff-progress-row')!, t = document.querySelector('.ff-top')!;
      return r.scrollWidth <= r.clientWidth + 1 && t.scrollWidth <= t.clientWidth + 1;
    });
    expect(fits, `${width} px`).toBe(true);
  }
});

test('the home screen opens every launch: no greeting, the garden lives behind, journal and settings open over it', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home');
  await expect(home).toBeVisible();
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  await expect(page.locator('.ff-home-news')).toBeHidden();
  await expect(page.locator('.ff-home-go')).toContainText('Light the first garden');
  await expect(page.locator('.ff-home-go')).toBeFocused();
  await expect(home.locator('.ff-home-coins')).toHaveAccessibleName(`${startingCoins} coins`);
  // The garden is drawn and moving; the board waits behind, out of reach.
  await expect(home).toHaveAttribute('data-scene', 'ready');
  const f0 = await page.evaluate(() => window.__ff.homeFrames());
  await expect.poll(() => page.evaluate(() => window.__ff.homeFrames())).toBeGreaterThan(f0 + 5);
  expect(await page.evaluate(() => window.__ff.level())).toBeNull();
  expect(await page.locator('.ff-top').evaluate((el) => el.closest('[inert]') != null)).toBe(true);
  // Settings opens over it and gives it back, with the board still out of reach.
  await home.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(home).toBeVisible();
  expect(await page.locator('.ff-top').evaluate((el) => el.closest('[inert]') != null)).toBe(true);
  expect(await home.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  // The button carries on into the first garden; the home garden's canvas is let go.
  await pastHome(page);
  await expect(home).toBeHidden();
  await expect(home.locator('canvas')).toHaveCount(0);
  expect((await level(page)).id).toBe((await page.evaluate(() => window.__ff.chapters()))[0]![0]);
});

test('settings on a tall and a small phone: the body scrolls alone, Done sits below it in view, and no line shows under it', async ({ page }) => {
  for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.locator('.ff-home').getByRole('button', { name: 'Settings' }).click();
    const sheet = page.locator('.ff-sheet').filter({ hasText: 'Settings' });
    const body = sheet.locator('.ff-sheet-body'), done = sheet.locator('.ff-sheet-done');
    await expect(done).toBeInViewport({ ratio: 1 });
    // Scrolled to its end, the body's last line is whole, and the body ends above the footer.
    await body.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const b = (await body.boundingBox())!, foot = (await sheet.locator('.ff-sheet-foot').boundingBox())!;
    const last = (await body.locator(':scope > :last-child').boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(foot.y + 0.5);
    expect(last.y + last.height).toBeLessThanOrEqual(b.y + b.height + 0.5);
    await done.click();
    await expect(sheet).toBeHidden();
  }
});

test('the home garden holds still under reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  await page.waitForTimeout(300);
  const frames = () => page.evaluate(() => window.__ff.homeFrames());
  const still = await frames();
  expect(still).toBeGreaterThan(0);
  // Pip waves (B11), whole and still: the arm up, no frames.
  expect(await pipEmote(page)).toBe('wave');
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(still);
  // The wave ends on its own: one frame puts the arm down, then the garden holds still again.
  await expect.poll(() => pipEmote(page), { timeout: 5000 }).toBeNull();
  await expect.poll(frames).toBe(still + 1);
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(still + 1);
  await ctx.close();
});

test('the chain: a drag looks up it (from open sky or a stone) and the card becomes a pill naming the island (B1); arrows pan, Home brings back the collapsed card', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home'), pill = page.locator('.ff-home-pill');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  await expect(pill).toBeHidden();
  await expect(home).toHaveAttribute('data-card', 'full');
  const stone = page.locator('.ff-island-stone').first();
  const before = await stone.boundingBox();
  const b = before!;
  // A drag that wanders off a stone and back onto it is still a drag, not a tap.
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  for (let i = 1; i <= 4; i++) await page.mouse.move(c.x + 15 * i, c.y);
  for (let i = 3; i >= 0; i--) await page.mouse.move(c.x + 15 * i, c.y);
  await page.mouse.up();
  await page.waitForTimeout(100);
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  // A drag that starts on a stone pans the chain and opens no chapter note.
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.width / 2 - 30 * i, b.y + b.height / 2 + 40 * i);
  await page.mouse.up();
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  const after = (await stone.boundingBox())!;
  expect(after.x).toBeLessThan(b.x - 100);
  expect(after.y).toBeGreaterThan(b.y + 100);
  await expect(pill).toBeVisible();
  await expect(pill).toHaveText(/^(The Orchard Finish the Rose Bed to cross|\?\?\? More to come)$/);
  // The pill is the card itself: the Rose Bed's name and buttons give way to it.
  await expect(home).toHaveAttribute('data-card', 'pill');
  await expect(page.locator('.ff-home-title')).toBeHidden();
  await expect(page.locator('.ff-island-list-btn')).toBeHidden();
  // Home looks back at the Rose Bed; the stones come back where they were.
  await page.locator('.ff-home-go').focus();
  await page.keyboard.press('Home');
  await expect(pill).toBeHidden();
  // Back home the card is collapsed (B0): the name and its count, no news until the next visit.
  await expect(home).toHaveAttribute('data-card', 'collapsed');
  await expect(page.locator('.ff-home-title')).toBeVisible();
  await expect.poll(async () => Math.round((await stone.boundingBox())!.x)).toBe(Math.round(b.x));
  // Arrow keys pan a step at a time, and a tap on a stone still shows its chapter.
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await stone.boundingBox())!.x).toBeLessThan(b.x - 40);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => Math.round((await stone.boundingBox())!.x)).toBe(Math.round(b.x));
  await stone.click();
  await expect(page.locator('.ff-home-title')).toHaveText('Chapter 1');
  // Looking up the chain by keys alone reaches the Orchard's name.
  await page.locator('.ff-home-go').focus();
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp'); }
  await expect(pill).toHaveText('The Orchard Finish the Rose Bed to cross');
});

test('on a touch screen a drag that starts on a stone pans the chain', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  const stone = page.locator('.ff-island-stone').first();
  const b = (await stone.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const cdp = await ctx.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number, py: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
  await touch('touchStart', x, y);
  for (let i = 1; i <= 10; i++) await touch('touchMove', x - 12 * i, y + 16 * i);
  await touch('touchEnd', 0, 0);
  await expect.poll(async () => (await stone.boundingBox())!.y).toBeGreaterThan(b.y + 80);
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  await ctx.close();
});

test('island to island: the arrows and dots fly between islands, the island in play\'s dot is ringed, and Home comes back', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home'), pill = page.locator('.ff-home-pill');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  const camera = () => page.evaluate(() => window.__ff.homeCamera());
  const dots = page.locator('.ff-island-nav-dot');
  await expect(dots).toHaveCount(4);
  const stone = page.locator('.ff-island-stone').first(), at = (await stone.boundingBox())!.y;
  await expect(dots.nth(0)).toHaveAttribute('data-home', '');
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
  await expect(dots.nth(0)).toHaveAccessibleName('The Rose Bed · your island');
  await expect(page.getByRole('button', { name: 'Back down the chain' })).toBeDisabled();
  // The island in view is named under its dot, always (B6), above the buttons.
  const name = page.locator('.ff-island-nav-name');
  const under = async (n: number) => {
    const d = (await dots.nth(n).boundingBox())!, t = (await name.boundingBox())!;
    expect(Math.abs(t.x + t.width / 2 - (d.x + d.width / 2))).toBeLessThan(2);
    expect(t.y).toBeGreaterThan(d.y + d.height);
  };
  await expect(name).toHaveText('The Rose Bed');
  await under(0);
  const nb = (await name.boundingBox())!;
  expect(nb.y + nb.height).toBeLessThanOrEqual((await page.locator('.ff-home-actions').boundingBox())!.y);
  // A long press names any dot and flies nowhere; the name in view comes back after.
  const far = (await dots.nth(3).boundingBox())!;
  await page.mouse.move(far.x + far.width / 2, far.y + far.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await expect(name).toHaveText('???');
  await under(3);
  await page.mouse.up();
  await page.waitForTimeout(700);
  expect((await camera()).near).toBe(0);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
  await expect(name).toHaveText('The Rose Bed', { timeout: 3000 });
  // A long press slid off the row and let go elsewhere still lets the name go back, and a later
  // Enter on that dot flies there as ever.
  await page.mouse.move(far.x + far.width / 2, far.y + far.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await expect(name).toHaveText('???');
  await page.mouse.move(far.x + far.width / 2, far.y - 120, { steps: 4 });
  await page.mouse.up();
  await expect(name).toHaveText('The Rose Bed', { timeout: 3000 });
  await dots.nth(3).focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await camera()).near).toBe(3);
  await page.keyboard.press('Home');
  await expect.poll(async () => (await camera()).near).toBe(0);
  await page.getByRole('button', { name: 'On up the chain' }).click();
  await expect.poll(async () => (await camera()).near).toBe(1);
  await expect(name).toHaveText('The Orchard');
  await under(1);
  await expect(pill).toHaveText('The Orchard Finish the Rose Bed to cross');
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await dots.nth(2).click();
  await expect.poll(async () => (await camera()).near).toBe(2);
  await expect(pill).toHaveText('The Mushroom Glade Finish the Orchard to cross');
  await dots.nth(3).click();
  await expect.poll(async () => (await camera()).near).toBe(3);
  await expect(page.getByRole('button', { name: 'On up the chain' })).toBeDisabled();
  await expect(pill).toHaveText('??? More to come');
  // A resize while the card is a pill (a phone's address bar) fits the island around the full card,
  // so the island is where it was once the card comes back.
  await dots.nth(2).click();
  await expect(home).toHaveAttribute('data-card', 'pill');
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 60 });
  await page.setViewportSize(size);
  await dots.nth(2).focus();
  // Home, from a nav button that has focus, glides back to the island in play.
  await page.keyboard.press('Home');
  await expect.poll(async () => (await camera()).near).toBe(0);
  await expect(pill).toBeHidden();
  expect((await camera()).z).toBe(1);
  await expect.poll(async () => Math.round((await stone.boundingBox())!.y)).toBe(Math.round(at));
});

test('the map button shows the whole chain (stones hide), a tap on an island flies there, and the button comes back in', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  const camera = () => page.evaluate(() => window.__ff.homeCamera());
  const map = page.getByRole('button', { name: 'The whole chain' });
  await expect(map).toHaveAttribute('aria-pressed', 'false');
  await map.click();
  await expect.poll(async () => (await camera()).z).toBeLessThan(0.85);
  await expect.poll(async () => (await camera()).live).toBe(false);
  await expect(home).toHaveAttribute('data-zoomed', 'out');
  await expect(map).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ff-island-stone').first()).toBeHidden();
  await expect(page.locator('.ff-home-pill')).toBeHidden();
  // Every island is on screen, inside the space above the nav row.
  const nav = (await page.locator('.ff-island-nav').boundingBox())!;
  for (const n of [0, 1, 2]) {
    const p = (await page.evaluate((i) => window.__ff.homeIslandPoint(i), n))!;
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(page.viewportSize()!.width);
    expect(p.y).toBeLessThan(nav.y);
  }
  // A tap on the Orchard flies there, back at the fitted zoom.
  const orchard = (await page.evaluate(() => window.__ff.homeIslandPoint(1)))!;
  await page.mouse.click(orchard.x, orchard.y);
  await expect.poll(async () => (await camera()).z).toBe(1);
  expect((await camera()).near).toBe(1);
  await expect(home).toHaveAttribute('data-zoomed', 'in');
  await expect(page.locator('.ff-home-pill')).toHaveText('The Orchard Finish the Rose Bed to cross');
  // Out and back in again with the button: it comes back to the island it left.
  await map.click();
  await expect.poll(async () => (await camera()).z).toBeLessThan(0.85);
  await map.click();
  await expect.poll(async () => (await camera()).z).toBe(1);
  expect((await camera()).near).toBe(1);
  // At the fitted zoom a tap on the Rose Bed, at the screen's edge, flies back to it.
  const rose = (await page.evaluate(() => window.__ff.homeIslandPoint(0)))!;
  await page.mouse.click(Math.min(Math.max(rose.x, 8), page.viewportSize()!.width - 8), Math.min(rose.y, nav.y - 8));
  await expect.poll(async () => (await camera()).near).toBe(0);
});

test('ctrl-scroll zooms out about the cursor and settles; a pinch zooms too; the reduced-motion scene then holds still', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  const camera = () => page.evaluate(() => window.__ff.homeCamera());
  const frames = () => page.evaluate(() => window.__ff.homeFrames());
  const blurBakes = (await camera()).blurBakes;
  expect(blurBakes).toBeGreaterThan(0);
  await page.mouse.move(195, 450);
  await page.keyboard.down('Control');
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 60);
  await page.keyboard.up('Control');
  // Mid-gesture the bakes are scaled; it settles (and rebakes) once the wheel stops.
  await expect.poll(async () => (await camera()).live).toBe(false);
  const out = (await camera()).z;
  expect(out).toBeLessThan(0.6);
  // The planned island's blur (seconds to raster on a slow phone) is never baked again for a zoom.
  expect((await camera()).blurBakes).toBe(blurBakes);
  // Never below the whole chain, never above the fitted island.
  await page.keyboard.down('Control');
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 200);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await camera()).live).toBe(false);
  expect((await camera()).z).toBe(1);
  // Pip's first emote has ended (its end draws a frame of its own).
  await expect.poll(() => pipEmote(page), { timeout: 8000 }).toBeNull();
  await page.waitForTimeout(200);
  const still = await frames();
  await page.waitForTimeout(600);
  expect(await frames()).toBe(still);
  // Two fingers moving apart and together: the pinch follows them, and lands at once.
  const cdp = await ctx.newCDPSession(page);
  const pinch = (type: 'touchStart' | 'touchMove' | 'touchEnd', d: number) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 450, id: 1 }, { x: 195 + d, y: 450, id: 2 }],
  });
  await pinch('touchStart', 120);
  for (let d = 110; d >= 50; d -= 10) await pinch('touchMove', d);
  expect((await camera()).live).toBe(true);
  await pinch('touchEnd', 0);
  await expect.poll(async () => (await camera()).live).toBe(false);
  expect((await camera()).z).toBeLessThan(0.7);
  expect((await camera()).blurBakes).toBe(blurBakes);
  await expect(page.locator('.ff-home-title')).toHaveText('The Rose Bed');
  await ctx.close();
});

test('from the Orchard, bigger than the Rose Bed, the map still frames the whole chain on screen', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters.slice(0, 6).flat());
  await page.waitForTimeout(400);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seen')) return;
    sessionStorage.setItem('seen', '1');
    const key = 'firefly-garden:progress';
    const o = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
    o.worldsSeen = ['rose-bed', 'orchard'];
    localStorage.setItem(key, JSON.stringify(o));
  });
  await page.reload();
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard');
  await page.getByRole('button', { name: 'The whole chain' }).click();
  await expect(home).toHaveAttribute('data-zoomed', 'out');
  await expect.poll(async () => (await page.evaluate(() => window.__ff.homeCamera())).live).toBe(false);
  // Each island's own size counts: every middle is on screen, the chain's spread centred across it.
  const w = page.viewportSize()!.width, nav = (await page.locator('.ff-island-nav').boundingBox())!;
  const xs: number[] = [];
  for (const n of [0, 1, 2]) {
    const p = (await page.evaluate((i) => window.__ff.homeIslandPoint(i), n))!;
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(w);
    expect(p.y).toBeLessThan(nav.y);
    xs.push(p.x);
  }
  expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - w / 2)).toBeLessThan(w * 0.1);
});

test('under reduced motion the map button and the dots cut straight to where they go', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  const camera = () => page.evaluate(() => window.__ff.homeCamera());
  await page.getByRole('button', { name: 'The whole chain' }).click();
  expect((await camera()).z).toBeLessThan(0.85);
  const dots = page.locator('.ff-island-nav-dot');
  const end = (await dots.count()) - 1;
  await dots.nth(end - 1).click();
  expect(await camera()).toEqual(expect.objectContaining({ z: 1, near: end - 1, live: false }));
  // An arrow that reaches the end of the chain hands its focus to the dot it reached.
  await page.getByRole('button', { name: 'On up the chain' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'On up the chain' })).toBeDisabled();
  expect(await page.evaluate((n) => document.activeElement === document.querySelectorAll('.ff-island-nav-dot')[n], end)).toBe(true);
  await ctx.close();
});

test('two presses of an arrow mid-glide go two islands on', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  const next = page.getByRole('button', { name: 'On up the chain' });
  await next.click();
  await next.click();
  await expect.poll(async () => (await page.evaluate(() => window.__ff.homeCamera())).near).toBe(2);
  await page.waitForTimeout(600);
  expect((await page.evaluate(() => window.__ff.homeCamera())).near).toBe(2);
});

for (const [w, h] of [[1920, 1080], [1280, 720]] as const) {
  test(`at ${w} x ${h} the map button zooms out to the whole chain and back in`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const home = page.locator('.ff-home');
    // A large first bake (the planned islands' blur) is slow in software rendering beside other workers.
    await expect(home).toHaveAttribute('data-scene', 'ready', { timeout: 15_000 });
    const map = page.getByRole('button', { name: 'The whole chain' });
    const z = async () => (await page.evaluate(() => window.__ff.homeCamera())).z;
    await map.click();
    await expect(home).toHaveAttribute('data-zoomed', 'out');
    await expect(map).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ff-island-stone').first()).toBeHidden();
    await expect.poll(z).toBeLessThan(1);
    await map.click();
    await expect.poll(z).toBe(1);
    await expect(home).toHaveAttribute('data-zoomed', 'in');
    await expect(map).toHaveAttribute('aria-pressed', 'false');
  });
}

test('the world flight: the fireflies build the bridge as they cross, it lights, and the camera settles on the next island', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  await expect(page.locator('.ff-island-spot-item[data-spot="path"] button')).toBeVisible();
  const done = page.evaluate(() => window.__ff.worldFlight(0));
  await expect(home).toHaveAttribute('data-world-flight', 'flying');
  await expect(home).toHaveAttribute('data-bridge', 'building');
  // No spot shows while the camera flies (B3).
  await expect(page.locator('.ff-island-spot-item[data-spot="path"] button')).toBeHidden();
  await done;
  await expect(home).toHaveAttribute('data-bridge', 'built');
  await expect(home).toHaveAttribute('data-world-flight', 'landed');
  await expect(home).toHaveAttribute('data-near', '1');
  await expect(page.locator('.ff-home-pill')).toHaveText('The Orchard The bridge is built');
  // The flight leaves one drawing loop behind it, as before (never a second).
  const rate = async () => { const f0 = await page.evaluate(() => window.__ff.homeFrames()); await page.waitForTimeout(1000); return (await page.evaluate(() => window.__ff.homeFrames())) - f0; };
  const after = await rate();
  await page.reload();
  await expect(home).toHaveAttribute('data-scene', 'ready');
  await page.waitForTimeout(300);
  const before = await rate();
  expect(after).toBeLessThan(before * 1.4);
  // A resize keeps the island the camera settled on in view.
  await page.evaluate(() => window.__ff.worldFlight(0));
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(home).toHaveAttribute('data-split', 'true');
  await expect(home).toHaveAttribute('data-near', '1');
});

test('under reduced motion the world flight cuts to its end', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  const home = page.locator('.ff-home');
  await expect(home).toHaveAttribute('data-scene', 'ready');
  const t = await page.evaluate(async () => { const t0 = performance.now(); await window.__ff.worldFlight(0); return performance.now() - t0; });
  expect(t).toBeLessThan(100);
  await expect(home).toHaveAttribute('data-world-flight', 'landed');
  await expect(home).toHaveAttribute('data-bridge', 'built');
  await expect(home).toHaveAttribute('data-near', '1');
  await page.waitForTimeout(300);
  const still = await page.evaluate(() => window.__ff.homeFrames());
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__ff.homeFrames())).toBe(still);
  await ctx.close();
});

for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 844, height: 390 }, { width: 640, height: 360 }, { width: 800, height: 450 }]) {
  test(`the home screen fits at ${size.width} × ${size.height}: caption and buttons whole, on screen, apart`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.locator('.ff-home')).toBeVisible({ timeout: HOME_SHOW });
    // Chapter 1 finished, so today's garden takes its row above the big button too.
    await page.waitForFunction(() => window.__ff != null);
    await page.evaluate(() => window.__ff.markSolved(window.__ff.chapters()[0]!));
    await page.reload();
    await expect(page.locator('.ff-home-daily')).toBeVisible({ timeout: HOME_SHOW });
    // Its flight not seen yet, so the card carries news, laid out with it.
    await expect(page.locator('.ff-home-news')).toHaveText('Chapter 1 is glowing');
    await page.evaluate(() => document.fonts.ready);
    // The longest words the home screen can say.
    await page.evaluate(() => {
      document.querySelector('.ff-home-news')!.textContent = 'Chapter 19 is glowing';
      document.querySelector('.ff-home-go-label')!.textContent = 'Light the first garden';
      document.querySelector('.ff-home-go-sub')!.textContent = 'Every garden is glowing';
      document.querySelector('.ff-home-coins-n')!.textContent = '9999';
    });
    const box = (sel: string) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    const fits = await page.evaluate(() => {
      const news = document.querySelector('.ff-home-news')!;
      const go = document.querySelector('.ff-home-go-label')!, sub = document.querySelector('.ff-home-go-sub')!, goB = document.querySelector('.ff-home-go')!;
      return {
        caption: news.scrollWidth <= news.clientWidth,
        label: go.getBoundingClientRect().width <= goB.getBoundingClientRect().width - 8,
        sub: sub.getBoundingClientRect().width <= goB.getBoundingClientRect().width - 8,
      };
    });
    expect(fits).toEqual({ caption: true, label: true, sub: true });
    const [title, say, actions, coins] = [await box('.ff-home-title'), await box('.ff-home-news'), await box('.ff-home-actions'), await box('.ff-home-coins')];
    const daily = await box('.ff-home-daily'), go = await box('.ff-home-go');
    expect(daily.b).toBeLessThanOrEqual(go.t);
    expect(daily.l).toBeGreaterThanOrEqual(actions.l - 0.5);
    for (const r of [say, actions, coins]) {
      expect(r.l).toBeGreaterThanOrEqual(0);
      expect(r.r).toBeLessThanOrEqual(size.width);
      expect(r.t).toBeGreaterThanOrEqual(0);
      expect(r.b).toBeLessThanOrEqual(size.height);
    }
    const apart = (a: typeof say, b: typeof say) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    expect(apart(say, actions)).toBe(true);
    expect(apart(say, coins)).toBe(true);
    expect(apart(title, actions)).toBe(true);
    expect(apart(title, coins)).toBe(true);
    expect(say.t).toBeGreaterThanOrEqual(title.b - 6);
    // Every chapter stone is on screen, clear of the card and the buttons, and is what a tap there hits.
    const card = await box('.ff-home-card');
    const stones = await page.locator('.ff-island-stone').evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, hit: top === el };
    }));
    expect(stones.length).toBeGreaterThan(0);
    for (const st of stones) {
      expect(st.hit).toBe(true);
      expect(st.l).toBeGreaterThanOrEqual(0);
      expect(st.r).toBeLessThanOrEqual(size.width);
      expect(apart(st, card)).toBe(true);
      expect(apart(st, actions)).toBe(true);
    }
  });
}

test('getting around: back on a garden opens the island home, and back steps back inside the game until there', async ({ page }) => {
  await open(page);
  const first = await level(page);
  await tapCell(page, first.answer[0]!);
  await expect.poll(async () => (await level(page)).placed).toEqual([first.answer[0]]);
  const home = page.locator('.ff-home');
  // Back on a garden opens the island home (the board is parked, never lost); its button carries on.
  await page.goBack();
  await expect(home).toBeVisible();
  expect(page.url()).toContain('localhost');
  await page.locator('.ff-home-go').click();
  await expect(home).toBeHidden();
  await expect.poll(async () => (await level(page))?.placed).toEqual([first.answer[0]]);
  // A sheet open on the garden: back closes it first.
  await page.locator('.ff-gear[aria-label=Settings]').first().click();
  await expect(page.locator('.ff-sheet-done')).toBeInViewport();
  await page.goBack();
  await expect(page.locator('.ff-sheet-done')).toBeHidden();
  // Garden, then the island home; there, back leaves the game.
  await page.goBack();
  await expect(home).toBeVisible();
  await page.goBack();
  await expect.poll(() => page.url()).not.toContain('localhost');
});

test('a grown garden replays from the journal: no coins, no chapter moment, and the next garden is still the next one', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  await page.evaluate((ids) => window.__ff.markSolved(ids), chapters[0]!.slice(0, 3));
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await page.locator('.ff-home').getByRole('button', { name: 'Garden journal' }).click();
  await expect(page.locator('.ff-journal-layer')).toBeVisible();
  await expect(page.locator('.ff-journal-play')).toHaveCount(3);
  const coins = (await page.evaluate(() => window.__ff.wallet())).coins;
  await page.locator('.ff-journal-play').nth(1).click();
  await expect(page.locator('.ff-journal-layer')).toBeHidden();
  await expect(page.locator('.ff-home')).toBeHidden();
  expect((await level(page)).id).toBe(chapters[0]![1]);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await expect(page.locator('.ff-complete-chip')).toBeHidden();
  expect((await page.evaluate(() => window.__ff.wallet())).coins).toBe(coins);
  const ends = (await page.evaluate(() => window.__ff.events())).filter((e) => e.type === 'level_end');
  expect(ends.at(-1)).toEqual(expect.objectContaining({ reason: 'replay', outcome: 'solved' }));
  for (const e of await page.evaluate(() => window.__ff.events())) expect(validateEvent(e), JSON.stringify(e)).toEqual([]);
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  await expect.poll(async () => (await level(page)).id).toBe(chapters[0]![3]);
});

test('vibration: a tick on a placement, a knock on a clash, a soft buzz on a hint, a flourish on a solve; off means none', async ({ page }) => {
  await open(page);
  const buzzes = () => page.evaluate(() => [...window.__ff.platform.haptics]);
  // The first garden's tiles 0 and 4 share a column with nothing between: the second clashes.
  await tapCell(page, 0);
  await expect.poll(buzzes).toEqual(['light']);
  await tapCell(page, 4);
  await expect.poll(buzzes).toEqual(['light', 'light', 'warn']);
  await page.locator('.ff-quiet', { hasText: 'Undo' }).click();
  await page.locator('.ff-quiet', { hasText: 'Undo' }).click();
  await expect.poll(async () => (await level(page)).placed).toEqual([]);
  await page.locator('.ff-hint').click();
  await expect.poll(async () => (await buzzes()).includes('soft')).toBe(true);
  await solveByTaps(page);
  await expect.poll(async () => (await buzzes()).at(-1)).toBe('success');
  // The setting: shown where the device can buzz; Off silences every buzz, and it is saved.
  await page.locator('.ff-gear[aria-label=Settings]').first().click();
  const row = page.getByRole('radiogroup', { name: 'Vibration' });
  await expect(row).toBeVisible();
  await row.getByRole('radio', { name: 'Off' }).click();
  await page.locator('.ff-sheet-done').click();
  const before = (await buzzes()).length;
  await expect.poll(() => page.locator('.ff-complete-panel').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.locator('.ff-complete-next').click();
  await tapCell(page, (await level(page)).answer[0]!);
  await page.waitForTimeout(300);
  expect((await buzzes()).length).toBe(before);
  await page.reload();
  await pastHome(page);
  await page.locator('.ff-gear[aria-label=Settings]').first().click();
  await expect(page.getByRole('radiogroup', { name: 'Vibration' }).getByRole('radio', { name: 'Off' })).toHaveAttribute('aria-checked', 'true');
});

test('a replay never costs a board: a retried garden with fireflies on it comes back after the replay', async ({ page }) => {
  await open(page);
  const chapters = await page.evaluate(() => window.__ff.chapters());
  const first = await level(page);
  await tapCell(page, first.answer[0]!);
  await tapCell(page, first.answer[1]!);
  await expect.poll(async () => (await level(page)).placed.length).toBe(2);
  // The island (parked), Continue (back as a retry with its fireflies, no moves yet), the island again.
  const garden = page.locator('.ff-top .ff-gear[aria-label="Garden"]');
  await garden.click();
  await page.locator('.ff-home-go').click();
  await expect.poll(async () => (await level(page))?.placed.length).toBe(2);
  await garden.click();
  await page.evaluate((ids) => window.__ff.markSolved(ids), [chapters[0]![5]!]);
  await page.locator('.ff-home').getByRole('button', { name: 'Garden journal' }).click();
  await page.locator('.ff-journal-play').first().click();
  await expect.poll(async () => (await level(page))?.id).toBe(chapters[0]![5]);
  // A replay never waits behind the island: its button goes to the real place (the parked board,
  // which the path serves next), with its fireflies.
  await garden.click();
  await expect(page.locator('.ff-home-go')).toContainText('garden 1');
  await page.locator('.ff-home-go').click();
  await expect.poll(async () => (await level(page))?.id).toBe(first.id);
  expect((await level(page)).placed.length).toBe(2);
});

test('back on the island home closes the journal or settings first, then leaves', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('.ff-home:not([hidden])');
  await expect(home).toBeVisible();
  await page.locator('.ff-home-icon[aria-label="Garden journal"]').click();
  await expect(page.locator('.ff-journal-layer')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.ff-journal-layer')).toBeHidden();
  expect(page.url()).toContain('localhost');
  await page.locator('.ff-home-icon[aria-label="Settings"]').click();
  await page.locator('.ff-sheet-done').click();
  // Closed with its own button: no guard is left behind, so one back leaves.
  await page.waitForTimeout(200);
  await page.goBack();
  await expect.poll(() => page.url()).not.toContain('localhost');
});
