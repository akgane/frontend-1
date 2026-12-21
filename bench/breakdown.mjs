// Холодная загрузка /review на ОБЫЧНОЙ production-сборке: время до появления строк и разбивка по категориям
// Chrome (Script / Layout / Style / Task), CPU ×4. Запуск: node bench/breakdown.mjs <dist dir> [reps]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { serve } from './server.mjs';

const [dist, repsArg] = process.argv.slice(2);
const REPS = Number(repsArg ?? 3);
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const { server, url } = await serve(path.resolve(dist));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const rows = [];
for (let i = 0; i < REPS; i++) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const c = await page.createCDPSession();
  await c.send('Performance.enable');
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('fakeguard-auth', JSON.stringify({ token: 't', username: 'm' }));
    const mo = new MutationObserver(() => { if (!window.__readyAt && document.querySelectorAll('[role=row]').length >= 2) window.__readyAt = performance.now(); });
    document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
  });
  await page.goto(`${url}/review`);
  await page.waitForFunction(() => document.querySelectorAll('[role=row]').length >= 2, { timeout: 60000 });
  await page.waitForFunction(() => window.__readyAt);
  const readyMs = await page.evaluate(() => window.__readyAt);
  const domNodes = await page.evaluate(() => document.querySelectorAll('*').length);
  await new Promise((r) => setTimeout(r, 1500));
  const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  rows.push({ readyMs, domNodes, script: m.ScriptDuration * 1000, layout: m.LayoutDuration * 1000, style: m.RecalcStyleDuration * 1000, task: m.TaskDuration * 1000, gcHeapMB: m.JSHeapUsedSize / 1048576 });
  await ctx.close();
}
console.log(JSON.stringify(Object.fromEntries(Object.keys(rows[0]).map((k) => [k, Math.round(median(rows.map((r) => r[k])))]))));
await browser.close(); server.close();
