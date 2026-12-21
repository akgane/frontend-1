// Загрузка при РЕАЛЬНО замедленной сети (Slow 4G: 1.6 Мбит/с, RTT 150 мс) и CPU ×4, холодный кэш.
// Метрики из Paint/LCP Timing браузера. Запуск: node bench/network.mjs <dist dir> <out.json> [reps]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import { serve } from './server.mjs';

const [dist, out, repsArg] = process.argv.slice(2);
const REPS = Number(repsArg ?? 5);
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const { server, url } = await serve(path.resolve(dist));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const result = {};
for (const [name, route, auth] of [['login', '/login', false], ['review', '/review', true]]) {
  const rows = [];
  for (let i = 0; i < REPS; i++) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    const c = await page.createCDPSession();
    await c.send('Network.enable');
    await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0, reqs = 0;
    c.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; });
    await page.evaluateOnNewDocument((withAuth) => {
      if (withAuth) localStorage.setItem('fakeguard-auth', JSON.stringify({ token: 't', username: 'm' }));
      window.__lcp = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
      const mo = new MutationObserver(() => { if (!window.__rowsAt && document.querySelectorAll('[role=row]').length >= 2) window.__rowsAt = performance.now(); });
      document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
    }, auth);
    await page.goto(`${url}${route}`, { waitUntil: 'load', timeout: 120000 });
    if (name === 'review') await page.waitForFunction(() => window.__rowsAt, { timeout: 120000 });
    else await page.waitForSelector('form', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const m = await page.evaluate(() => ({
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, lcp: window.__lcp, rowsAt: window.__rowsAt ?? 0,
    }));
    rows.push({ ...m, transferKB: bytes / 1024, requests: reqs });
    await ctx.close();
  }
  result[name] = Object.fromEntries(Object.keys(rows[0]).map((k) => [k, +median(rows.map((r) => r[k])).toFixed(1)]));
  result[name].runs = rows;
}
await browser.close(); server.close();
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ login: { ...result.login, runs: undefined }, review: { ...result.review, runs: undefined } }));
