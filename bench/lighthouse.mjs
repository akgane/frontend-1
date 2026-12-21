// Lighthouse (navigation, mobile-эмуляция по умолчанию: simulated Slow 4G + 4x CPU) для /login и /review.
// Запуск: node bench/lighthouse.mjs <dist dir> <out.json> <reports-dir> [reps]
import puppeteer from 'puppeteer-core';
import { startFlow } from 'lighthouse';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './server.mjs';

const [dist, out, reportsDir, repsArg] = process.argv.slice(2);
const REPS = Number(repsArg ?? 3);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
fs.mkdirSync(reportsDir, { recursive: true });

const { server, url } = await serve(path.resolve(dist));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

const pages = { login: { path: '/login', auth: false }, review: { path: '/review', auth: true } };
const result = {};
for (const [name, cfg] of Object.entries(pages)) {
  const rows = [];
  for (let i = 0; i < REPS; i++) {
    const page = await browser.newPage();
    if (cfg.auth) await page.evaluateOnNewDocument(() => localStorage.setItem('fakeguard-auth', JSON.stringify({ token: 'mock-jwt-token', username: 'moderator' })));
    const flow = await startFlow(page, { config: { extends: 'lighthouse:default', settings: { onlyCategories: ['performance'], disableStorageReset: true } } });
    await flow.navigate(`${url}${cfg.path}`);
    const flowResult = await flow.createFlowResult();
    const lhr = flowResult.steps[0].lhr;
    const a = lhr.audits;
    const reqs = a['network-requests'].details.items.filter((x) => x.resourceType === 'Script');
    rows.push({
      score: Math.round(lhr.categories.performance.score * 100),
      fcp: a['first-contentful-paint'].numericValue,
      lcp: a['largest-contentful-paint'].numericValue,
      tbt: a['total-blocking-time'].numericValue,
      si: a['speed-index'].numericValue,
      cls: a['cumulative-layout-shift'].numericValue,
      jsTransferKB: reqs.reduce((s, x) => s + x.transferSize, 0) / 1024,
      jsRequests: reqs.length,
      domNodes: a['dom-size'].numericValue,
      mainThreadMs: a['mainthread-work-breakdown'].numericValue,
      bootupMs: a['bootup-time'].numericValue,
    });
    if (i === 0) fs.writeFileSync(path.join(reportsDir, `${name}.html`), await flow.generateReport());
    await page.close();
    console.error(`${name} rep ${i + 1}/${REPS}: score ${rows.at(-1).score}`);
  }
  result[name] = { median: Object.fromEntries(Object.keys(rows[0]).map((k) => [k, +median(rows.map((r) => r[k])).toFixed(2)])), runs: rows };
}
await browser.close();
server.close();
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v.median])), null, 1));
