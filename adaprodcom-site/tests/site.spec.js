import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const url = new URL('../index.html', import.meta.url).href;
const goTo = (page, chapter, end) => page.evaluate(([c, e]) => {
  const r = document.getElementById(c).getBoundingClientRect();
  scrollTo({ top: scrollY + (e ? r.bottom - innerHeight : r.top - innerHeight), behavior: 'instant' });
}, [chapter, end]);

for (const [name, viewport] of [['telefon', { width: 375, height: 740 }], ['tableta', { width: 768, height: 1024 }], ['desktop', { width: 1440, height: 900 }]]) {
  test(`${name}: capitolele 3D merg înainte și înapoi`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewportSize(viewport);
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    for (const chapter of ['cereale', 'nutret', 'lapte']) {
      await goTo(page, chapter, true);
      await expect.poll(() => page.evaluate((c) => window.__ada.loaded[c], chapter)).toBe(60);
      await expect.poll(() => page.evaluate((c) => window.__ada.frames[c], chapter)).toBe(59);
    }
    await goTo(page, 'cereale', false);
    await expect.poll(() => page.evaluate(() => Object.values(window.__ada.frames))).toEqual([0, 0, 0]);
    expect(errors).toEqual([]);
  });
}

test('meniul de telefon se deschide și se închide din tastatură', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(url);
  const link = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Cereale' });
  await expect(link).toBeHidden();
  await page.getByRole('button', { name: 'Meniu' }).press('Enter');
  await expect(link).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeHidden();
});

test('formularul pregătește e-mailul de programare', async ({ page }) => {
  await page.goto(url);
  await page.getByLabel('Nume complet').fill('Ana Pop');
  await page.getByLabel('Email').fill('ana@exemplu.ro');
  await page.getByLabel('Număr de telefon').fill('0700 000 000');
  await page.getByLabel('Tip vizită').selectOption('Vizită școlară');
  await page.getByRole('button', { name: 'Scrie e-mailul' }).click();
  const mail = decodeURIComponent(await page.evaluate(() => window.__ada.mailto));
  expect(mail).toContain('mailto:office@adaprodcom.ro');
  expect(mail).toContain('ana@exemplu.ro');
  expect(mail).toContain('Vizită școlară');
});

test('fără JavaScript textul și produsele rămân vizibile', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(url);
  await expect(page.getByText('livrat integral către Hochland România')).toBeVisible();
  await expect(page.locator('.lapte .poster')).toBeVisible();
});

for (const width of [375, 1440]) test(`accesibilitate (axe), ${width}px, mișcare redusă`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await goTo(page, 'lapte', true);
  await expect.poll(() => page.evaluate(() => window.__ada.loaded.lapte)).toBe(1);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

test('toate fotografiile se încarcă, iar galeria se derulează din buton', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  const stricate = await page.evaluate(() => Promise.all([...document.images].map(async (i) => { i.loading = 'eager'; try { await i.decode(); } catch { return i.src; } })));
  expect(stricate.filter(Boolean)).toEqual([]);
  const galerie = page.locator('.galerie').first();
  await galerie.getByRole('button', { name: 'Fotografia următoare' }).click();
  await expect.poll(() => galerie.locator('.banda').evaluate((b) => b.scrollLeft)).toBeGreaterThan(300);
});

test('literele, câmpul de hectare și ceasul răspund la derulare și click', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  const la = (sel, f) => page.evaluate(([s, k]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * k, behavior: 'instant' }); }, [sel, f]);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await la('.hero', 1);
  await expect.poll(() => page.evaluate(() => window.__ada.hero.p)).toBe(1);
  await expect(page.locator('.hero-cifre')).toBeVisible();
  await la('.hero', 0);
  await expect.poll(() => page.evaluate(() => window.__ada.hero.p)).toBe(0);
  await la('.zi', 1);
  await expect(page.locator('.ceas')).toHaveText('16:30');
  await la('.zi', 0);
  await expect(page.locator('.ceas')).toHaveText('4:30');
  const grau = page.getByRole('button', { name: 'Grâu' });
  await grau.click();
  await expect(grau).toHaveAttribute('aria-pressed', 'true');
  await grau.press('Enter');
  await expect(grau).toHaveAttribute('aria-pressed', 'false');
});

for (const [name, viewport] of [['telefon', { width: 375, height: 740 }], ['desktop', { width: 1440, height: 900 }]]) test(`versiunea cu pagini, ${name}: fiecare pagină arată doar secțiunile ei`, async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize(viewport);
  await page.goto(url.replace('index.html', 'pagini.html'));
  await expect(page.getByRole('heading', { level: 1, name: 'Fermă integrată' })).toBeVisible();
  await expect(page.locator('#cereale')).toBeHidden();
  await page.locator('.usi').getByRole('link', { name: 'Cereale' }).click();
  for (const [id, urmatoarea] of [['cereale', 'Nutreț'], ['nutret', 'Lapte'], ['lapte', 'Ferma'], ['ferma', 'Despre noi'], ['despre', 'Programează o vizită']]) {
    await expect.poll(() => page.evaluate(() => window.__ada.pagina)).toBe(id);
    await expect(page.locator('.cortina')).toBeHidden();
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-pag]')].filter((s) => s.offsetHeight).every((s) => s.dataset.pag === window.__ada.pagina))).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    const next = page.locator('.urmeaza');
    await expect(next).toContainText(urmatoarea);
    if (['cereale', 'nutret', 'lapte'].includes(id)) {
      await goTo(page, id, true);
      await expect.poll(() => page.evaluate((c) => window.__ada.frames[c], id)).toBe(59);
    }
    await next.click();
  }
  await expect(page.getByLabel('Nume complet')).toBeVisible();
  await expect(page.locator('.urmeaza')).toBeHidden();
  await page.goBack();
  await expect(page.locator('#despre')).toBeVisible();
  expect(errors).toEqual([]);
});

test('versiunea cu pagini: accesibilitate și link direct', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const id of ['top', 'cereale', 'nutret', 'lapte', 'ferma', 'despre', 'vizita']) {
    await page.goto('about:blank');
    await page.goto(`${url.replace('index.html', 'pagini.html')}#${id}`);
    await expect(page.locator(`#${id}`)).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${id} ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  }
});
