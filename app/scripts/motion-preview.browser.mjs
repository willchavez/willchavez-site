import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=(process.argv[2] || 'http://127.0.0.1:4321').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  const page=await browser.newPage({viewport, reducedMotion:'no-preference'});
  const errors=[]; page.on('pageerror', e=>errors.push(e.message));
  await page.goto(base+'/'); await page.locator('[data-motion-launch]').click();
  assert.equal(await page.locator('#motion-lab-panel').isVisible(),true);
  await page.locator('label:has([value="current"])').click();
  assert.equal(await page.locator('html').getAttribute('data-motion-mode'),'current');
  await page.locator('label:has([value="proposed"])').click();
  await page.locator('#motion-speed').selectOption('slow');
  assert.equal(await page.locator('html').getAttribute('data-motion-mode'),'proposed');
  await page.locator('.motion-demo-trigger').click();
  assert.equal(await page.locator('.motion-demo-menu').isVisible(),true);
  await page.locator('.motion-demo-trigger').click();
  await page.waitForFunction(()=>document.querySelector('.motion-demo-menu').hidden);
  await page.locator('[data-motion-example="list"]').click();
  await page.locator('[data-motion-list]').click();
  assert.equal(await page.locator('.motion-example-list > div').first().textContent(),'Books 03');
  await page.locator('[data-motion-example="card"]').click();
  await page.locator('.motion-demo-card').click();
  assert.equal(await page.locator('.motion-demo-card').getAttribute('aria-expanded'),'true');
  await page.locator('[data-motion-example="press"]').click();
  await page.locator('[data-motion-save]').click();
  assert.equal(await page.locator('[data-motion-save]').textContent(),'Saved ✓');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator('[data-motion-close]').click();
  await page.goto(base+'/enjoying'); assert.equal(await page.locator('html').getAttribute('data-motion-speed'),'slow');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-motion-launch]').click();
  assert.equal(await page.locator('[data-motion-reduced]').isVisible(),true);
  await page.locator('.motion-demo-trigger').click();
  assert.equal(await page.locator('.motion-demo-menu').isVisible(),true);
  await page.locator('.motion-demo-trigger').click();
  assert.equal(await page.locator('.motion-demo-menu').isVisible(),false);
  assert.deepEqual(errors, []);
  await page.close();
 }
 console.log('Motion preview: mode, speed, demos, persistence, mobile, reduced motion.');
} finally { await browser.close(); }
