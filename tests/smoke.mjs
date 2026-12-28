// FM Panel smoke test: loads index.html at phone and desktop sizes,
// visits every section, and reports each tool card by name.
import { chromium } from 'playwright';
import { pathToFileURL } from 'url';
import path from 'path';

const file = pathToFileURL(path.resolve('index.html')).href;
const viewports = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

const browser = await chromium.launch();
let failures = 0;

for (const vp of viewports) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(file, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1500);

  const navCount = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-page], .rail-btn, .nav-btn, .tab-btn')];
    return els.length;
  });
  for (let i = 0; i < navCount; i++) {
    await page.evaluate(idx => {
      const els = [...document.querySelectorAll('[data-page], .rail-btn, .nav-btn, .tab-btn')];
      if (els[idx]) els[idx].click();
    }, i).catch(() => {});
    await page.waitForTimeout(250);
  }

  const tools = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    return cards.map((c, i) => {
      const h = c.querySelector('h1,h2,h3,.card-title');
      const name = (h ? h.textContent : '').trim().replace(/\s+/g, ' ').slice(0, 80) || `tool-${i + 1}`;
      const hasControl = !!c.querySelector('button,input,textarea,select,a[href]');
      return { name, hasControl, text: c.textContent.trim().length };
    });
  });

  console.log(`\n=== ${vp.name} (${vp.width}x${vp.height}) — ${tools.length} tools ===`);
  for (const t of tools) {
    const ok = t.text > 0 && t.hasControl;
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${t.name}`);
  }
  if (tools.length === 0) { failures++; console.log('FAIL  no tools found'); }
  for (const e of errors) { failures++; console.log(`FAIL  page error: ${e.slice(0, 200)}`); }
  await page.close();
}

await browser.close();
console.log(failures === 0 ? '\nALL PASS ✅' : `\n${failures} FAILURE(S) ❌`);
process.exit(failures === 0 ? 0 : 1);
