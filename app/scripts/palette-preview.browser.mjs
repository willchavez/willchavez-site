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
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(244, 244, 244)');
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

  const surfaces = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } });
  const surfacePage = await surfaces.newPage();
  const backgroundOf = selector => surfacePage.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor);
  await surfacePage.goto(base + '/portfolio');
  assert.equal(await backgroundOf('body'), 'rgb(244, 244, 244)');
  assert.equal(await backgroundOf('#portfolio-results[data-view="grid"] .project-image'), 'rgb(255, 255, 255)');
  await surfacePage.locator('.portfolio-view-toggle [data-layout-choice="list"]').click();
  assert.equal(await backgroundOf('#portfolio-results[data-view="list"] .portfolio-card'), 'rgb(255, 255, 255)');
  await surfacePage.goto(base + '/notes');
  assert.equal(await backgroundOf('.note-list .note-card'), 'rgb(255, 255, 255)');
  await surfacePage.goto(base + '/enjoying?view=list');
  assert.equal(await backgroundOf('#enjoying-results[data-view="list"] #list .ent'), 'rgb(255, 255, 255)');
  await surfacePage.goto(base + '/about');
  for (const card of await surfacePage.locator('.about-cards .about-card').all()) {
    assert.equal(await card.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
  }
  await surfacePage.locator('.palette-preview summary').click();
  await surfacePage.locator('[data-palette-mode="dark"]').click();
  assert.equal(await backgroundOf('.about-cards .about-card'), 'rgb(37, 40, 42)');
  await surfaces.close();
  console.log('Palette, backgrounds, card surfaces, navigation, presentations, reload, and mobile width passed.');
} finally {
  await browser.close();
}
