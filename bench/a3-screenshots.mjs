/**
 * Скриншоты трёх ролей для отчёта Assignment 3.
 * Запуск: npm run build && npx vite preview --port 4173 (в другом терминале),
 *         cd bench && npm install && node a3-screenshots.mjs ../docs/img
 * Путь к Chrome задан ниже (Windows); на Linux замените на /usr/bin/google-chrome.
 */
import puppeteer from 'puppeteer-core';

const OUT = process.argv[2];
const BASE = 'http://localhost:4173';
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  defaultViewport: { width: 1280, height: 760, deviceScaleFactor: 1.5 },
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function session(role) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  return { ctx, page };
}

async function login(page, username) {
  const user = await page.$('input:not([type=password])');
  await user.focus();
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await user.type(username);
  await page.type('input[type=password]', '1234');
  await page.click('button[type=submit]');
  try { await page.waitForSelector('.topbar', { timeout: 8000 }); }
  catch (e) { await page.screenshot({ path: `${OUT}/debug.png` }); throw e; }
  await wait(1200);
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/a3_${name}.png` });
  console.log('saved', name);
}

// 1. Login (гость пытался открыть защищённый адрес)
{
  const { ctx, page } = await session();
  await page.goto(`${BASE}/profiles?status=pending&minScore=0.7`, { waitUntil: 'networkidle0' });
  await wait(300);
  await shot(page, '01_login');
  // 2. Manager: после входа — обратно на тот же URL с фильтрами; открыть карточку и принять решение
  await login(page, 'manager');
  await page.waitForSelector('.profile-list li a');
  const first = await page.$('.profile-list li a');
  await first.click();
  await page.waitForSelector('article');
  await wait(400);
  await page.click('button.danger');
  await wait(1500);
  const tabs = await page.$$('.tabs a');
  await tabs[1].click();
  await wait(800);
  await shot(page, '02_manager_profiles');
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
  await wait(1500);
  await shot(page, '03_manager_admin_audit');
  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle0' });
  await wait(800);
  await shot(page, '04_manager_users_403');
  await ctx.close();
}

// 3. Admin
{
  const { ctx, page } = await session();
  await login(page, 'admin');
  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle0' });
  await wait(1500);
  await shot(page, '05_admin_users');
  await ctx.close();
}

// 4. User
{
  const { ctx, page } = await session();
  await login(page, 'user');
  await page.goto(`${BASE}/profiles/12?q=100&sort=age_asc`, { waitUntil: 'networkidle0' });
  await wait(1500);
  await shot(page, '06_user_profile_readonly');
  await page.goto(`${BASE}/review`, { waitUntil: 'networkidle0' });
  await wait(800);
  await shot(page, '07_user_review_403');
  await ctx.close();
}

await browser.close();
