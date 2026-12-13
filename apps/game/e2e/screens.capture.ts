import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { E2EHooks } from '../src/ui/app.ts';

/**
 * The screen map (`npm run screens`): walks every path a player can take, from the welcome
 * home to the islands, gardens, hints, chapter and world flights, journal and settings, and
 * saves one phone-sized screenshot per screen to `apps/game/e2e/screens-out/`, with a line
 * per shot in `manifest.jsonl` (id, flow, title, what it shows). The UI review board is built
 * from those files; add a `shot()` here when a new screen lands and re-run. Not a test: it
 * asserts only what it needs to reach each screen.
 */

declare global {
  interface Window {
    __ff: E2EHooks;
  }
}

const OUT = join(import.meta.dirname, 'screens-out');
mkdirSync(OUT, { recursive: true });

/** A fixed morning, so the daily garden, welcome gift and moon land the same each run. */
const DAY = (d: number) => new Date(2026, 11, d, 10, 0);

async function shot(page: Page, id: string, flow: string, title: string, note: string): Promise<void> {
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, `${id}.png`) });
  await shotLine(page, id, flow, title, note);
}

/** A close-up of Pip on the home screen, showing `emote` (waited for). */
async function pipShot(page: Page, id: string, emote: string, title: string, note: string): Promise<void> {
  await expect.poll(async () => (await page.evaluate(() => window.__ff.homePip()))?.emote).toBe(emote);
  const p = (await page.evaluate(() => window.__ff.homePip()))!;
  await page.screenshot({ path: join(OUT, `${id}.png`), clip: { x: p.x - 70, y: p.y - 80, width: 140, height: 130 } });
  await shotLine(page, id, 'Pip', title, note);
}

async function shotLine(page: Page, id: string, flow: string, title: string, note: string): Promise<void> {
  appendFileSync(join(OUT, 'manifest.jsonl'), JSON.stringify({ id, flow, title, note, viewport: page.viewportSize() }) + '\n');
}

const level = (page: Page) => page.evaluate(() => window.__ff.level()!);
const chapters = (page: Page) => page.evaluate(() => window.__ff.chapters());

async function homeReady(page: Page): Promise<void> {
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  await page.evaluate(() => document.fonts.ready);
}

async function pastHome(page: Page): Promise<void> {
  await page.locator('.ff-home:not([hidden]) .ff-home-go').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
  await page.evaluate(() => document.fonts.ready);
}

async function tapCell(page: Page, cell: number): Promise<void> {
  const p = await page.evaluate((c) => window.__ff.cellPoint(c), cell);
  if (!p) throw new Error(`cell ${cell} is not on screen`);
  await page.mouse.click(p.x, p.y);
}

async function solveByTaps(page: Page): Promise<void> {
  for (let round = 0; round < 4 && !(await level(page)).solved; round++) {
    const l = await level(page);
    const answer = new Set(l.answer);
    for (const c of l.placed) if (!answer.has(c) && !l.locked.includes(c)) await tapCell(page, c);
    for (const c of l.answer) {
      const now = await level(page);
      if (now.solved) return;
      if (now.marks.includes(c)) await tapCell(page, c);
      if (!now.placed.includes(c) && !now.locked.includes(c)) await tapCell(page, c);
    }
    await page.waitForTimeout(200);
  }
  await expect.poll(async () => (await level(page)).solved).toBe(true);
}

/** Mark these gardens solved and open that one. */
async function jump(page: Page, solved: string[], open: string): Promise<void> {
  await page.evaluate(({ ids, id }) => {
    window.__ff.markSolved(ids);
    window.__ff.openLevel(id);
  }, { ids: solved, id: open });
  await expect.poll(async () => (await level(page)).id).toBe(open);
  await page.evaluate(() => document.fonts.ready);
}

test.describe.configure({ mode: 'parallel' });
test.use({ deviceScaleFactor: 2 });

test('01 welcome: first launch, settings, planting, the chain and the map', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await page.waitForTimeout(800);
  await shot(page, '01-home-first', 'Welcome & home', 'First launch', 'Every launch opens here. New player: the island\'s name, no greeting, Light the first garden.');
  await page.locator('.ff-home').getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('.ff-sheet').filter({ hasText: 'Settings' })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '02-settings', 'Welcome & home', 'Settings sheet', 'Sound, vibration, motion, play log, garden code. Opens from the gear on home or in a garden.');
  const panel = page.locator('.ff-sheet').filter({ hasText: 'Settings' }).locator('.ff-sheet-body');
  await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForTimeout(300);
  await shot(page, '03-settings-bottom', 'Welcome & home', 'Settings, scrolled: garden code', 'The lower half of Settings: copy play log, copy or enter a garden code.');
  await page.getByRole('button', { name: 'Enter a garden code' }).click();
  await page.waitForTimeout(300);
  await shot(page, '04-garden-code', 'Welcome & home', 'Enter a garden code', 'Carrying progress to another device.');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.ff-sheet').filter({ hasText: 'Settings' })).toBeHidden();

  await page.locator('.ff-home-sprout').click();
  await page.waitForTimeout(300);
  await shot(page, '05a-plant-spots', 'Welcome & home', 'The Plant button: every spot', 'One spot glows by default; the sprout by the coins shows the rest, the affordable ones glowing (B3).');
  const path = page.locator('.ff-island-spot-item[data-spot="path"] button');
  await path.click();
  await expect(page.locator('.ff-plant')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '05-plant-sheet', 'Welcome & home', 'Plant sheet: the garden path', 'Tapping a glowing spot on the island: pick a look, see the price and what is left.');
  await page.locator('.ff-plant').getByRole('radio').nth(1).click();
  await page.locator('.ff-plant-go').click();
  await expect(page.locator('.ff-plant')).toBeHidden();
  await page.waitForTimeout(1500);
  await shot(page, '06-home-planted', 'Welcome & home', 'A piece planted', 'The home after planting the path: coins spent, the piece drawn on the island.');

  await page.getByRole('button', { name: 'On up the chain' }).click();
  await expect(page.locator('.ff-home-pill')).toHaveText(/Orchard/);
  await page.waitForTimeout(900);
  await shot(page, '07-chain-orchard', 'Islands & travel', 'Up the chain: the Orchard (planned)', 'Arrows and dots fly between islands; a planned island is blurred, and the card becomes a pill naming it.');
  await page.locator('.ff-island-nav-dot').nth(2).click();
  await expect(page.locator('.ff-home-pill')).toHaveText(/\?\?\?/);
  await page.waitForTimeout(900);
  await shot(page, '08-chain-unknown', 'Islands & travel', 'An island not yet designed', 'The end of the chain: a dark silhouette labelled ???.');
  await page.getByRole('button', { name: 'The whole chain' }).click();
  await expect(page.locator('.ff-home')).toHaveAttribute('data-zoomed', 'out');
  await page.waitForTimeout(900);
  await shot(page, '09-map', 'Islands & travel', 'The whole chain (map)', 'The map button zooms out to every island; a tap on one flies there.');
});

test('02 home: journal and chapter list', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  const ch = await chapters(page);
  await page.evaluate((ids) => window.__ff.markSolved(ids), [...ch[0]!, ...ch[1]!.slice(0, 3)]);
  await page.reload();
  await homeReady(page);
  await page.locator('.ff-home').getByRole('button', { name: 'Garden journal' }).click();
  const journal = page.getByRole('dialog', { name: 'Garden journal' });
  await expect(journal).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, '10-journal-current', 'Journal', 'Journal: the chapter in play', 'A page per chapter: pressed gardens so far, the seal not stamped yet.');
  await journal.getByRole('button', { name: 'Previous chapter' }).click();
  await page.waitForTimeout(600);
  await shot(page, '11-journal-sealed', 'Journal', 'Journal: a finished chapter', 'Chapter 1 sealed, every garden pressed; tap one to replay it.');
  await page.keyboard.press('Escape');
  await expect(journal).toBeHidden();
  const list = page.locator('.ff-island-list-btn');
  if (await list.isVisible()) {
    await list.click();
    await page.waitForTimeout(500);
    await shot(page, '12-chapter-list', 'Islands & travel', 'Chapter list', 'The island\'s chapters as a sheet in the card\'s place on a phone: done, in play, waiting. Close brings the card back.');
  }
});

test('03 first garden: teach, play, mark, clash, solve', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  await page.waitForTimeout(600);
  await shot(page, '13-garden-first', 'Play', 'The first garden', 'Opens with the goal taught in the status card; the jar shows the firefly count.');
  const l = await level(page);
  await tapCell(page, l.answer[0]!);
  await page.waitForTimeout(600);
  await shot(page, '14-garden-firefly', 'Play', 'A firefly placed', 'One tap places a firefly; its light spreads.');
  // A clash: a second firefly on a tile the first one lights.
  const wrong = l.paths.find((c) => !l.answer.includes(c));
  if (wrong !== undefined) {
    await tapCell(page, wrong);
    await page.waitForTimeout(700);
    await shot(page, '15-garden-wrong', 'Play', 'A wrong move', 'A firefly where none belongs: how the board and status card react.');
    await tapCell(page, wrong);
  }
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '16-complete', 'Play', 'Garden complete', 'The complete card: coins, the leaf for no hints, Next and Garden.');
});

test('04 hints: free hints, a pointing hint, then the hint sheet', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  const ch = await chapters(page);
  await jump(page, [], ch.at(-1)!.at(-1)!);
  await page.waitForTimeout(600);
  await shot(page, '17-garden-big', 'Play', 'A late, large garden', 'The build\'s last garden: the biggest board, with lanterns and the chapter dots.');
  const l = await level(page);
  await tapCell(page, l.answer[0]!);
  for (let n = 1; n <= 3; n++) {
    await page.getByRole('button', { name: /^Hint/ }).click();
    await expect.poll(async () => (await level(page)).hints).toBe(n);
    await page.waitForTimeout(900);
    await shot(page, `18-hint-${n}`, 'Hints', `Free hint ${n} of 3`, 'One tap, no sheet: the hint crosses tiles or rings a bush, and the status card says why.');
    const now = await level(page);
    const next = now.answer.find((c) => !now.placed.includes(c));
    if (next !== undefined) await tapCell(page, next);
  }
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, '19-hint-sheet', 'Hints', 'More hints: the video offer', 'After three free hints the sheet offers a video for more, or Not now.');
});

test('05 garden doubler and settings over play', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  const ch1 = (await chapters(page))[0]!;
  await jump(page, ch1.slice(0, 4), ch1[4]!);
  await page.locator('.ff-top').getByRole('button', { name: 'Settings' }).click();
  await page.waitForTimeout(500);
  await shot(page, '20-settings-play', 'Play', 'Settings over a garden', 'The gear in a garden\'s top bar opens the same sheet over the board.');
  await page.getByRole('button', { name: 'Done' }).click();
  await solveByTaps(page);
  await expect(page.locator('.ff-complete-double')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '21-complete-doubler', 'Play', 'Complete with the garden doubler', 'Every fifth garden: watch a video to double the garden\'s coins.');
});

test('06 chapter end: card, bonus, stone-to-stone flight, next chapter', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  const ch = await chapters(page);
  await jump(page, ch[0]!.slice(0, -1), ch[0]!.at(-1)!);
  await solveByTaps(page);
  await expect(page.locator('.ff-complete-next')).toHaveText(/Finish chapter/);
  await page.waitForTimeout(1500);
  await shot(page, '22-complete-chapter-last', 'Chapters', 'A chapter\'s last garden', 'The complete card\'s button becomes Finish chapter.');
  await page.locator('.ff-complete-next').click();
  await expect(page.locator('.ff-chapter-card')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '23-chapter-card', 'Chapters', 'Chapter complete card', 'Over the island, the home card hidden: the chapter bonus, the clean-chapter bonus, a video to double it, Start chapter 2.');
  await page.locator('.ff-chapter-go').click();
  await expect(page.locator('.ff-island-flier')).toHaveCount(1);
  await page.screenshot({ path: join(OUT, '24-stone-flight.png') }); // mid-flight: no settle wait
  await shotLine(page, '24-stone-flight', 'Chapters', 'Stone-to-stone flight', 'A firefly flies from the finished chapter\'s stone to the next, then the garden opens.');
  await expect.poll(async () => (await level(page))?.id, { timeout: 10_000 }).toBe(ch[1]![0]);
  await page.waitForTimeout(800);
  await shot(page, '25-chapter2-first', 'Chapters', 'Chapter 2\'s first garden', 'A chapter\'s first garden says what it brings in the status card.');
});

test('07 returning player: welcome back, waiting garden, welcome gift, daily', async ({ page }) => {
  await page.clock.setFixedTime(DAY(11));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  await tapCell(page, (await level(page)).answer[0]!);
  await page.locator('.ff-top .ff-gear[aria-label="Garden"]').click();
  await expect(page.locator('.ff-island')).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, '26-home-from-garden', 'Welcome & home', 'Back to the island from a garden', 'The garden button in the top bar opens the home over the parked board.');
  await page.waitForTimeout(400);
  await page.clock.setFixedTime(DAY(12));
  await page.reload();
  await homeReady(page);
  await expect(page.locator('.ff-home-gift')).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, '27-home-welcome-back', 'Welcome & home', 'Next day: the gift', 'A returning player: no greeting, +coins from the fireflies by the coin chip.');

  const ch = await chapters(page);
  await pastHome(page);
  await page.evaluate((ids) => window.__ff.markSolved(ids), ch[0]!);
  await page.evaluate((id) => window.__ff.openLevel(id), ch[1]![0]!);
  await page.waitForTimeout(400);
  await page.reload();
  await homeReady(page);
  await expect(page.locator('.ff-home-daily')).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, '28-home-daily', 'Daily', 'Home with today\'s garden', 'Once chapter 1 glows, the home offers today\'s garden beside Continue.');
  await page.locator('.ff-home-daily').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
  await page.waitForTimeout(800);
  await shot(page, '29-daily-garden', 'Daily', 'Today\'s garden', 'The daily board: titled Today\'s garden, its area beside the difficulty where the row has room, paid once a day.');
  await solveByTaps(page);
  await expect(page.locator('.ff-complete')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '30-daily-complete', 'Daily', 'Today\'s garden complete', 'The daily\'s complete card; Next carries on along the path.');
});

test('08 world flight: build the bridge to the Orchard', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await pastHome(page);
  const ch = await chapters(page);
  const c5 = ch[4]!;
  await jump(page, [...ch.slice(0, 4).flat(), ...c5.slice(0, -1)], c5.at(-1)!);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  await expect(page.locator('.ff-chapter-go')).toHaveText(/Build the bridge/, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await shot(page, '31-island-complete', 'Islands & travel', 'Island finished: Build the bridge', 'Chapter 5 ends the Rose Bed: the card offers the bridge to the Orchard.');
  await page.locator('.ff-chapter-go').click();
  await expect(page.locator('.ff-home')).toHaveAttribute('data-world-flight', 'flying');
  await page.waitForTimeout(1200);
  await shot(page, '32-world-flight', 'Islands & travel', 'World flight: the bridge builds', 'The fireflies build the rope bridge as they cross to the next island.');
  await expect(page.locator('.ff-home-title')).toHaveText('The Orchard', { timeout: 10_000 });
  // Pip first: the wonder lasts a few seconds from the home's first frame.
  await pipShot(page, '44-pip-wonder', 'wonder', 'Pip in wonder', 'The home opens on a new island for the first time: Pip in wonder.');
  await page.waitForTimeout(1200);
  await shot(page, '33-home-orchard', 'Islands & travel', 'Home on the Orchard', 'The home opens afresh on the new island, its first stone the chapter in play.');
  await pastHome(page);
  await page.waitForTimeout(800);
  await shot(page, '34-orchard-garden', 'Chapters', 'The Orchard\'s first garden', 'A shaped garden with open sky; the teaching line for the new area.');
});

test('09 Glade and the ending', async ({ page }) => {
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  const ch = await chapters(page);
  const glade = (await page.evaluate(() => window.__ff.areas())).indexOf('Mushroom Glade');
  if (glade >= 0) {
    await page.evaluate((ids) => window.__ff.markSolved(ids), ch.slice(0, glade).flat());
    await page.reload();
    await homeReady(page);
    await pastHome(page);
    await page.waitForTimeout(800);
    await shot(page, '35-glade-mushroom', 'Chapters', 'The Glade: mushrooms taught', 'Chapter 11 opens with "New: mushrooms" in the status card.');
  }
  const all = ch.flat();
  await jump(page, all.slice(0, -1), all.at(-1)!);
  await solveByTaps(page);
  await page.locator('.ff-complete-next').click();
  await expect(page.locator('.ff-chapter-card')).toContainText('Every garden is glowing');
  await page.waitForTimeout(1500);
  await shot(page, '36-ending-card', 'Chapters', 'The ending card', 'The build\'s last chapter: Every garden is glowing, thank you for playing.');
  await page.locator('.ff-chapter-go').click();
  await expect(page.locator('.ff-chapter-card')).toBeHidden();
  await page.waitForTimeout(1500);
  await shot(page, '37-home-finished', 'Islands & travel', 'The finished home', 'Every stone lit, news: Every garden glows. Today\'s garden is the main button; once solved it reads A new garden tomorrow.');
});

test('10 wide screens: home and a garden on a laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.setFixedTime(DAY(12));
  await page.goto('/');
  await homeReady(page);
  await page.waitForTimeout(900);
  await shot(page, '38-wide-home', 'Wide screens', 'Home on a laptop', 'The same home at 1280 × 800, as a web portal shows it.');
  await pastHome(page);
  await page.waitForTimeout(800);
  await shot(page, '39-wide-garden', 'Wide screens', 'A garden on a laptop', 'The play screen at 1280 × 800: the side panel beside the board.');
});

test("11 Pip's emotes: a face and a symbol, never words", async ({ browser }) => {
  // Reduced motion: each emote lands whole and still, so the close-ups are the same every run.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const close = (id: string, emote: string, title: string, note: string) => pipShot(page, id, emote, title, note);
  await page.clock.setFixedTime(DAY(11));
  await page.goto('/');
  await homeReady(page);
  await close('40-pip-wave', 'wave', 'Pip waves', 'Coming home: Pip waves from the cottage door (a close-up; on screen Pip is about 25 px tall).');
  await page.clock.setFixedTime(DAY(12));
  await page.reload();
  await homeReady(page);
  await close('41-pip-doze', 'doze', 'Pip dozes', 'The welcome-back gift: Pip dozed while you were away, and wakes with a wave when the gift is put away.');
  const ch = await chapters(page);
  await page.evaluate((ids) => window.__ff.markSolved(ids), ch[0]!);
  await page.reload();
  await homeReady(page);
  await close('42-pip-heart', 'heart', 'Pip is glad', "A chapter just finished: a heart in Pip's bubble as the firefly flies on to the next lantern.");
  await page.reload();
  await homeReady(page);
  await close('43-pip-today', 'today', "Pip points at today's garden", "While today's garden waits, Pip's bubble holds a firefly.");
  await ctx.close();
});
