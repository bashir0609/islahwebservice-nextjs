import { fork } from 'node:child_process';
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const output = process.argv[2];
if (!output) throw new Error('Supply a NEW screenshot output directory');
await mkdir(output, { recursive: false });
const server = fork(new URL('./performance-profile.mjs', import.meta.url), ['--serve'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
let browser;
const cleanup = async () => { try { await browser?.close(); } finally { if (server.connected) server.disconnect(); server.kill(); } };
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => cleanup().finally(() => process.exit(1)));
const deadline = setTimeout(() => cleanup().finally(() => process.exit(1)), 60000);
try {
  const port = await new Promise((accept, reject) => { server.once('message', ({ port }) => accept(port)); server.once('error', reject); server.once('exit', code => reject(new Error(`Server exited ${code}`))); });
  browser = await chromium.launch({ executablePath: chromium.executablePath(), headless: true });
  const results = [];
  for (const width of [375, 768, 1350]) {
    const page = await browser.newPage({ viewport: { width, height: 940 }, reducedMotion: 'reduce' });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.screenshot({ path: `${output}/${width}-top.png` });
    for (const section of await page.locator('.reference-home > section').all()) {
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
    }
    if (process.argv.includes('--compare-desktop') && width > 680) {
      let index = 0;
      for (const section of await page.locator('.reference-home > section').all()) {
        await section.scrollIntoViewIfNeeded();
        const deferred = await section.screenshot({ animations: 'disabled' });
        await section.evaluate(node => { node.style.contentVisibility = 'visible'; node.style.containIntrinsicSize = 'none'; });
        const eager = await section.screenshot({ animations: 'disabled' });
        await writeFile(`${output}/${width}-section-${index}-deferred.png`, deferred);
        await writeFile(`${output}/${width}-section-${index}-eager.png`, eager);
        assert.ok(deferred.equals(eager), `Section ${index} differs between deferred and eager rendering at ${width}px`);
        await section.evaluate(node => { node.style.removeProperty('content-visibility'); node.style.removeProperty('contain-intrinsic-size'); });
        index++;
      }
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(100);
    const geometry = await page.locator('.reference-home > section').evaluateAll(nodes => nodes.map(node => ({ class: node.className, height: node.getBoundingClientRect().height, width: node.getBoundingClientRect().width })));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Overflow at ${width}`);
    await page.screenshot({ path: `${output}/${width}-full.png`, fullPage: true });
    results.push({ width, geometry });
    await page.close();
  }
  await writeFile(`${output}/geometry.json`, JSON.stringify(results, null, 2));
  console.log('PASS: homepage sections rendered and no horizontal overflow at 375, 768, 1350px');
} finally { clearTimeout(deadline); await cleanup(); }
