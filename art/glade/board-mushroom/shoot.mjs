// Renders the board-mushroom options sheet to out/board-mushroom.png.
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const here = import.meta.dirname;
const repo = join(here, '../../..');
const server = await createServer({ root: here, configFile: false, logLevel: 'warn', server: { port: 5199, fs: { allow: [repo] } } });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1640, height: 900 }, deviceScaleFactor: Number(process.env.DPR ?? 2) });
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await page.goto('http://localhost:5199/');
  await page.waitForSelector('body[data-ready]');
  await page.screenshot({ path: join(here, 'out/board-mushroom.png'), fullPage: true });
} finally {
  await browser.close();
  await server.close();
}
