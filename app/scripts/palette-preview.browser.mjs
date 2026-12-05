// Run against a built site before publishing the color-palette preview.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = (process.argv[2] || 'http://localhost:4321').replace(/\/$/, '');
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
  args: ['--no-sandbox'],
});

try {
  const context = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/');
  await page.locator('.palette-preview summary').click();
  for (const palette of ['original', 'cobalt', 'pine', 'violet']) {
    await page.locator(`[data-palette-choice][value="${palette}"]`).check();
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(233, 233, 233)');
    await page.locator('[data-palette-mode="dark"]').click();
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(23, 25, 26)');
    await page.locator('[data-palette-mode="light"]').click();
  }
  await page.locator('[data-background-choice="#ffffff"]').click();
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
  await page.locator('[data-background-color]').fill('#f0f0f0');
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(240, 240, 240)');
  await page.locator('[data-palette-choice][value="cobalt"]').check();
  await page.locator('[data-palette-mode="dark"]').click();
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(23, 25, 26)');
  await page.locator('[data-background-choice="#242628"]').click();
  assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(36, 38, 40)');
  await page.locator('[data-palette-mode="light"]').click();
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(240, 240, 240)');
  await page.locator('[data-palette-mode="dark"]').click();

  await page.locator('.desktop-nav a[href$="/portfolio"]').click();
  await page.waitForURL(/\/portfolio(?:\?|$)/);
  assert.equal(await page.locator('html').getAttribute('data-palette'), 'cobalt');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.locator('.palette-preview summary').click();
  await page.locator('[data-palette-choice][value="violet"]').check();
  await page.locator('.project-title-link[href$="/portfolio/genui-bebop"]').click();
  await page.waitForURL(/\/portfolio\/genui-bebop(?:\?|$)/);
  await page.locator('[data-project-present]').click();
  await page.waitForURL(/\/portfolio\/genui-bebop\/present(?:\?|$)/);
  assert.equal(await page.locator('html').getAttribute('data-palette'), 'violet');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--paper').trim()), '#242628');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-palette'), 'violet');
  assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(36, 38, 40)');
  await page.locator('.palette-preview summary').click();
  await page.locator('[data-palette-choice][value="original"]').check();
  assert.equal(await page.locator('html').getAttribute('data-palette'), null);

  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, colorScheme: 'light' });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(base + '/portfolio');
  await mobilePage.locator('.palette-preview summary').click();
  await mobilePage.locator('[data-palette-choice][value="pine"]').check();
  await mobilePage.locator('[data-background-choice="#f4f4f4"]').click();
  assert.equal(await mobilePage.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(244, 244, 244)');
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  await mobile.close();
  await context.close();
  console.log('Palette and background switching, light/dark modes, navigation, presentations, reload, and mobile width passed.');
} finally {
  await browser.close();
}
