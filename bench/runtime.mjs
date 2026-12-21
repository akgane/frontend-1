// Рантайм-измерения: React Profiler (production-profiling сборка) + Event Timing + Long Tasks + память.
// CPU замедлен в 4 раза (CDP Emulation.setCPUThrottlingRate) — имитация среднего ноутбука/телефона.
// Запуск: node bench/runtime.mjs <dist-profiling dir> <out.json> [reps]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './server.mjs';

const [dist, out, repsArg] = process.argv.slice(2);
const REPS = Number(repsArg ?? 5);
const THROTTLE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const INIT = () => {
  localStorage.setItem('fakeguard-auth', JSON.stringify({ token: 'mock-jwt-token', username: 'moderator' }));
  window.__PERF__ = { commits: [], renders: {} };
  window.__longTasks = [];
  window.__events = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__longTasks.push(e.duration))).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__events.push({ n: e.name, d: e.duration }))).observe({ type: 'event', durationThreshold: 16, buffered: true });
  const mo = new MutationObserver(() => {
    if (!window.__readyAt && document.querySelectorAll('[role=row]').length >= 2) window.__readyAt = performance.now();
  });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
};

const snap = (page) => page.evaluate(() => ({
  commits: window.__PERF__.commits.slice(), renders: { ...window.__PERF__.renders }, longTasks: window.__longTasks.slice(), events: window.__events.slice(),
}));
const reset = (page) => page.evaluate(() => { window.__PERF__.commits.length = 0; window.__PERF__.renders = {}; window.__longTasks.length = 0; window.__events.length = 0; });
const summarize = (s) => ({
  commits: s.commits.length,
  renderMs: +s.commits.reduce((a, c) => a + c.actual, 0).toFixed(1),
  maxCommitMs: +Math.max(0, ...s.commits.map((c) => c.actual)).toFixed(1),
  longTaskMs: +s.longTasks.reduce((a, d) => a + d, 0).toFixed(1),
  maxEventMs: Math.max(0, ...s.events.map((e) => e.d)),
  renders: s.renders,
});

async function heap(client) {
  await client.send('HeapProfiler.collectGarbage');
  const { metrics } = await client.send('Performance.getMetrics');
  return metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1048576;
}

const { server, url } = await serve(path.resolve(dist));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--js-flags=--expose-gc'] });
const runs = [];
for (let r = 0; r < REPS; r++) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const client = await page.createCDPSession();
  await client.send('Performance.enable');
  await client.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await page.evaluateOnNewDocument(INIT);
  const res = {};

  // M — холодная загрузка страницы /review до появления строк
  const t0 = Date.now();
  await page.goto(`${url}/review`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__readyAt, { timeout: 60000 });
  res.mount = {
    readyMs: await page.evaluate(() => Math.round(window.__readyAt)),
    ...summarize(await snap(page)),
    domNodes: await page.evaluate(() => document.querySelectorAll('*').length),
  };
  await sleep(1500);
  res.mount.heapMB = +(await heap(client)).toFixed(1);

  // S — выбор 10 строк (чекбоксы)
  await reset(page);
  for (let i = 0; i < 10; i++) {
    const boxes = await page.$$('input[type=checkbox][aria-label^="Выбрать"]');
    await boxes[i].click();
    await sleep(120);
  }
  await sleep(500);
  res.select = summarize(await snap(page));

  // D — решение по одной строке (оптимистичное обновление + уведомление)
  await reset(page);
  const btn = await page.$('button.danger');
  await btn.click();
  await page.waitForFunction(() => /помечен как фейк/.test(document.body.innerText), { timeout: 20000 });
  await sleep(500);
  res.decision = summarize(await snap(page));

  // F — фильтр «только выше порога»: включить и выключить (две смены набора строк)
  await reset(page);
  const chk = await page.$('.filters label.row input[type=checkbox]');
  await chk.click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await sleep(1200);
  await chk.click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await sleep(1200);
  res.filter = { ...summarize(await snap(page)), domNodes: await page.evaluate(() => document.querySelectorAll('*').length) };

  // T — ввод в поиск (последним: сужает список) (8 символов, 60 мс между нажатиями)
  await reset(page);
  await page.click('input[aria-label="Поиск по имени"]');
  await page.keyboard.type('user_100', { delay: 60 });
  await sleep(1500);
  res.typing = summarize(await snap(page));

  runs.push(res);
  await ctx.close();
  console.error(`rep ${r + 1}/${REPS} done (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
await browser.close();
server.close();

const agg = {};
for (const sc of Object.keys(runs[0])) {
  agg[sc] = {};
  for (const k of Object.keys(runs[0][sc])) {
    if (k === 'renders') {
      const names = new Set(runs.flatMap((x) => Object.keys(x[sc].renders)));
      agg[sc].renders = Object.fromEntries([...names].map((n) => [n, median(runs.map((x) => x[sc].renders[n] ?? 0))]));
    } else agg[sc][k] = median(runs.map((x) => x[sc][k]));
  }
}
fs.writeFileSync(out, JSON.stringify({ throttle: THROTTLE, reps: REPS, median: agg, runs }, null, 2));
console.log(JSON.stringify(agg, null, 1));
