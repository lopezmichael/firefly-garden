// Renders both board-look rounds: out/board-look.png (round 1) and out/round2.png (round 2).
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const here = import.meta.dirname;
const repo = join(here, '../..');
const server = await createServer({ root: here, configFile: false, logLevel: 'warn', server: { port: 5198, fs: { allow: [repo] } } });
await server.listen();
const browser = await chromium.launch();
try {
  for (const [url, file] of [['', 'board-look.png'], ['round2.html', 'round2.png']]) {
    const page = await browser.newPage({ viewport: { width: 1640, height: 900 }, deviceScaleFactor: Number(process.env.DPR ?? 2) });
    page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
    await page.goto(`http://localhost:5198/${url}`);
    await page.waitForSelector('body[data-ready]');
    await page.screenshot({ path: join(here, 'out', file), fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
