import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const url = new URL('../index.html', import.meta.url).href;

for (const [name, viewport] of [['telefon', { width: 375, height: 740 }], ['tableta', { width: 768, height: 1024 }], ['desktop', { width: 1440, height: 900 }]]) {
  test(`${name}: fără erori, fără scroll orizontal, sticla se umple`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewportSize(viewport);
    await page.goto(url);
    await expect.poll(() => page.evaluate(() => window.__ada?.webgl)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.evaluate(() => scrollTo({ top: document.querySelector('#drum').getBoundingClientRect().bottom - innerHeight, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => window.__ada.fill)).toBeGreaterThan(0.9);
    await expect(page.getByRole('link', { name: 'Contact' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('mișcare redusă: cifrele apar direct', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await expect(page.locator('.fact dd').first()).toHaveText('peste 2.000');
});

test('fără JavaScript conținutul rămâne vizibil', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(url);
  await expect(page.getByText('Laptele este livrat către Hochland România.')).toBeVisible();
  await expect(page.getByRole('link', { name: '0264 327 281' })).toBeVisible();
});

test('accesibilitate (axe)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});
