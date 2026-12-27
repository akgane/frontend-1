/** Рендер диаграмм docs/diagrams/assignment3.html в PNG: cd bench && node a3-diagrams.mjs ../docs/diagrams/assignment3.html ../docs/img */
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
const [src, out] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, defaultViewport: { width: 1120, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage();
await p.goto(pathToFileURL(resolve(src)).href);
for (const id of ['fig-routes', 'fig-flow']) { const el = await p.$('#' + id); await el.screenshot({ path: `${out}/${id}.png` }); }
await b.close();
