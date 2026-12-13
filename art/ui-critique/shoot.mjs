// Renders the UI-critique mocks: the islands (islands.ts), the original Pip (pip/render.mjs), the live-game takes (live.capture.ts, on
// the e2e build), then one PNG per question from index.html into out/.
//   node art/ui-critique/shoot.mjs [--no-live]
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const here = import.meta.dirname;
const repo = join(here, '../..');
execFileSync('node', [join(here, 'islands.ts')], { stdio: 'inherit' });
execFileSync('node', [join(here, 'pip/render.mjs')], { stdio: 'inherit' });
if (!process.argv.includes('--no-live')) execFileSync('npx', ['playwright', 'test', '-c', join(here, 'playwright.config.ts')], { stdio: 'inherit', cwd: repo });
const server = await createServer({ root: here, configFile: false, logLevel: 'warn', server: { port: 5199, fs: { allow: [repo] } } });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await page.goto('http://localhost:5199/');
  await page.waitForSelector('body[data-ready]');
  await page.waitForLoadState('networkidle');
  for (const id of ['q2', 'q3', 'q4', 'q6', 'q8', 'q10', 'b7', 'b11']) await page.locator(`#${id}`).screenshot({ path: join(here, 'out', `sheet-${id}.png`) });
} finally {
  await browser.close();
  await server.close();
}
