import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { join } from 'node:path';
import type { E2EHooks } from '../../apps/game/src/ui/app.ts';

/**
 * Mock takes on the live game (reference only, nothing here ships): the e2e build with CSS and
 * words changed in the page, one PNG per take in `out/`. Q2 the settings segments, Q3 the garden's
 * running number, E7 the Plant button. Questions are in docs/plans/2026-12-12-ui-critique.md.
 */
declare global { interface Window { __ff: E2EHooks } }

const OUT = join(import.meta.dirname, 'out');
const PLUM = '#3b2745'; // the island's soft outline (the Rose Bed board's ink)
const DAY = new Date(2026, 11, 12, 10, 0);
test.use({ deviceScaleFactor: 2 });

async function home(page: Page): Promise<void> {
  await page.clock.setFixedTime(DAY);
  await page.goto('/');
  await expect(page.locator('.ff-home')).toHaveAttribute('data-scene', 'ready');
  await page.evaluate(() => document.fonts.ready);
}

async function style(page: Page, css: string): Promise<void> {
  await page.evaluate((c) => {
    document.getElementById('mock')?.remove();
    const s = document.createElement('style');
    s.id = 'mock'; s.textContent = c;
    document.head.append(s);
  }, css);
  await page.waitForTimeout(150);
}

test('Q2 settings: the selected segment', async ({ page }) => {
  await home(page);
  await page.locator('.ff-home').getByRole('button', { name: 'Settings' }).click();
  const sheet = page.locator('.ff-sheet').filter({ hasText: 'Settings' });
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(400);
  const plumLines = `.ff-sheet .ff-segments, .ff-sheet .ff-sheet-quiet, .ff-sheet .ff-sheet-done, .ff-sheet .ff-sheet-ad { border-color: ${PLUM}; }`;
  const takes: [string, string][] = [
    ['q2-today', ''],
    ['q2-plum', `${plumLines} .ff-sheet .ff-segment[aria-checked='true'] { background: ${PLUM}; color: var(--ff-paper); }`],
    ['q2-gold', `${plumLines} .ff-sheet .ff-segments { padding: 3px; gap: 3px; } .ff-sheet .ff-segment { border-radius: 7px; min-height: 40px; }
      .ff-sheet .ff-segment[aria-checked='true'] { background: var(--ff-gold); color: ${PLUM}; box-shadow: inset 0 0 0 1.5px ${PLUM}; }`],
  ];
  for (const [name, css] of takes) {
    await style(page, css);
    await sheet.screenshot({ path: join(OUT, `${name}.png`) });
  }
});

test('Q3 the running number', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await home(page);
  await page.locator('.ff-home:not([hidden]) .ff-home-go').click();
  await page.waitForFunction(() => window.__ff?.level() != null);
  const ch = await page.evaluate(() => window.__ff.chapters());
  const solved = [...ch[0]!, ...ch[1]!.slice(0, 2)];
  await page.evaluate(({ ids, id }) => { window.__ff.markSolved(ids); window.__ff.openLevel(id); }, { ids: solved, id: ch[1]![2]! });
  await expect.poll(async () => (await page.evaluate(() => window.__ff.level()!)).id).toBe(ch[1]![2]!);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  const n = solved.length + 1;
  const clip = { x: 0, y: 0, width: 360, height: 330 };
  await page.screenshot({ path: join(OUT, 'q3-today.png'), clip });

  // "Chapter 2 · Garden 3" at the title's 32 px wraps at 360 px, so every take keeps "Garden 3" as
  // the title and moves the chapter to a small line; the top bar loses "3 of 10".
  const retitle = async (html: string, label: string | null) => {
    await page.evaluate(([h, l]) => {
      document.querySelector('.ff-title')!.innerHTML = h!;
      const lab = document.querySelector('.ff-chapter-label') as HTMLElement;
      if (l === null) lab.style.visibility = 'hidden'; else { lab.style.visibility = ''; lab.textContent = l; }
    }, [html, label] as const);
    // A resize re-places the moon against the title's last letter.
    await page.setViewportSize({ width: 361, height: 780 });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.waitForTimeout(400);
  };
  const small = `font: 600 12px/1 var(--ff-font-body); letter-spacing: 0.08em; color: var(--ff-paper-quiet);`;
  await style(page, `.mock-line { display: block; margin-top: 4px; ${small} }`);
  await retitle(`Garden 3<span class="mock-line">CHAPTER 2 · NO. ${n}</span>`, null);
  await page.screenshot({ path: join(OUT, 'q3-under.png'), clip });

  await style(page, `.mock-line { display: block; margin-top: 4px; ${small} }
    .mock-tag { display: inline-grid; place-items: center; vertical-align: 0.35em; margin-left: 8px; min-width: 30px; height: 24px; padding: 0 6px;
      border-radius: 6px; transform: rotate(-5deg); background: var(--ff-seal); color: var(--ff-on-seal); font: 700 12px/1 var(--ff-font-body); }`);
  await retitle(`Garden 3<span class="mock-tag">${n}</span><span class="mock-line">CHAPTER 2</span>`, null);
  await page.screenshot({ path: join(OUT, 'q3-tag.png'), clip });

  await style(page, `.mock-line { display: block; margin-top: 4px; ${small} }`);
  await retitle(`Garden 3<span class="mock-line">CHAPTER 2</span>`, `No. ${n}`);
  await page.screenshot({ path: join(OUT, 'q3-topbar.png'), clip });
});

test('E7 the Plant button', async ({ page }) => {
  await home(page);
  await page.locator('.ff-island-spot-item[data-spot="path"] button').click();
  const sheet = page.locator('.ff-plant');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(400);
  const card = sheet;
  await style(page, '');
  await card.screenshot({ path: join(OUT, 'e7-today.png') });
  await style(page, `.ff-sheet .ff-plant-go { background: var(--ff-seal); color: var(--ff-on-seal); }
    .ff-sheet .ff-plant-go .ff-cost { background: var(--ff-paper); color: var(--ff-sumi); }`);
  await card.screenshot({ path: join(OUT, 'e7-seal.png') });
});
