import { fork } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

const self = fileURLToPath(import.meta.url);
// Serve only prerendered build output, never application source or environment files.
if (process.argv[2] === '--serve') {
  const root = resolve('.vercel/output/static');
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
  const server = createServer(async (req, res) => {
    try {
      let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (path !== root && !path.startsWith(root + sep)) throw new Error('Invalid path');
      if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
      let body = await readFile(path);
      res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        body = gzipSync(body);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
      }
      res.end(body);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  server.listen(0, '127.0.0.1', () => process.send({ port: server.address().port }));
  process.on('disconnect', () => server.close());
} else {
  // Usage: node scripts/performance-profile.mjs <lighthouse package directory> <new output directory> [runs=3]
  const [packageDir, outputDir, count = '3'] = process.argv.slice(2);
  const runs = Number(count);
  if (!packageDir || !outputDir || !Number.isInteger(runs) || runs < 3 || runs > 9) throw new Error('Supply Lighthouse package directory, NEW output directory, and 3–9 runs');
  const output = resolve(outputDir);
  await mkdir(output, { recursive: false });
  const require = createRequire(resolve(packageDir, 'package.json'));
  const { default: lighthouse } = await import(pathToFileURL(resolve(packageDir, 'core/index.js')));
  const { default: desktopConfig } = await import(pathToFileURL(resolve(packageDir, 'core/config/desktop-config.js')));
  const launcher = await import(pathToFileURL(require.resolve('chrome-launcher')));
  const buildHash = async () => createHash('sha256').update(await readFile('.vercel/output/static/index.html')).digest('hex');
  const homepageHash = await buildHash();
  const { chromium } = await import('@playwright/test');
  const server = fork(self, ['--serve'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  let chrome;
  let stopping = false;
  const cleanup = async () => {
    if (stopping) return;
    stopping = true;
    try { await chrome?.kill(); }
    finally { if (server.connected) server.disconnect(); server.kill(); }
  };
  const deadline = setTimeout(() => { console.error('Performance profiling exceeded 240 seconds'); cleanup().finally(() => process.exit(1)); }, 240000);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => cleanup().finally(() => process.exit(1)));
  try {
    const port = await new Promise((accept, reject) => {
      server.once('message', ({ port }) => accept(port));
      server.once('error', reject);
      server.once('exit', code => reject(new Error(`Static server exited: ${code}`)));
    });
    const samples = [];
    for (let run = 1; run <= runs; run++) {
      for (const device of ['mobile', 'desktop']) {
        chrome = await launcher.launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless', '--no-first-run', '--disable-extensions'] });
        const result = await lighthouse(`http://127.0.0.1:${port}/`, {
          port: chrome.port, output: 'json', onlyCategories: ['performance', 'accessibility'], logLevel: 'error',
        }, device === 'desktop' ? desktopConfig : undefined);
        assert.equal(result.lhr.configSettings.formFactor, device);
        assert.equal(await buildHash(), homepageHash, 'Build changed during profiling; discard this batch');
        if (result.lhr.runtimeError) throw new Error(JSON.stringify(result.lhr.runtimeError));
        const prefix = resolve(output, `${device}-${run}`);
        await writeFile(`${prefix}.lhr.json`, JSON.stringify(result.lhr, null, 2));
        await writeFile(`${prefix}.trace.json`, JSON.stringify(result.artifacts.Trace));
        await writeFile(`${prefix}.network.json`, JSON.stringify(result.artifacts.DevtoolsLog));
        const audits = result.lhr.audits;
        const sample = { device, run, score: result.lhr.categories.performance.score * 100, accessibility: result.lhr.categories.accessibility.score * 100 };
        for (const [key, id] of Object.entries({ fcp: 'first-contentful-paint', lcp: 'largest-contentful-paint', tbt: 'total-blocking-time', cls: 'cumulative-layout-shift', speedIndex: 'speed-index' })) sample[key] = audits[id].numericValue;
        samples.push(sample);
        console.log(JSON.stringify(sample));
        await chrome.kill();
        chrome = undefined;
      }
    }
    const median = values => { values.sort((a, b) => a - b); const middle = Math.floor(values.length / 2); return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2; };
    const medians = Object.fromEntries(['mobile', 'desktop'].map(device => [device, Object.fromEntries(['score', 'accessibility', 'fcp', 'lcp', 'tbt', 'cls', 'speedIndex'].map(key => [key, median(samples.filter(s => s.device === device).map(s => s[key]))]))]));
    const summary = { homepageHash, measuredAt: new Date().toISOString(), lighthouseVersion: require('./package.json').version, scope: 'Local production static homepage; gzip; Lighthouse default simulated throttling per device; fresh Chrome per run; not Vercel or field CWV', samples, medians };
    await writeFile(resolve(output, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({ medians }, null, 2));
  } finally { clearTimeout(deadline); await cleanup(); }
}
