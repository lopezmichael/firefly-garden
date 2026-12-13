// Renders the original Pip (designed for the painted home, commit 61df30d: art/home/pip.js and
// lib.js, copied here unchanged) as transparent PNGs for the Q10 mocks: out/pip-<expr>.png.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const here = import.meta.dirname, out = join(here, '../out');
const js = ['lib', 'pip'].map((f) => readFileSync(join(here, `${f}.js`), 'utf8')).join('\n');
const b = await chromium.launch();
try {
  for (const expr of ['smile', 'happy', 'wink']) {
    const p = await b.newPage({ viewport: { width: 240, height: 260 }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
    await p.setContent('<body style="margin:0;background:transparent"><canvas id="c" width="480" height="520" style="width:240px;height:260px"></canvas></body>');
    await p.addScriptTag({ content: `${js}\nconst x = document.getElementById('c').getContext('2d'); x.scale(2, 2); seed = 11;\npip(x, 120, 150, 52, { lantern: 'hybrid', garland: true, expr: ${JSON.stringify(expr)} });` });
    await p.locator('#c').screenshot({ path: join(out, `pip-${expr}.png`), omitBackground: true });
    await p.close();
  }
} finally { await b.close(); }
