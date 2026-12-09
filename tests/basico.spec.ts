import { test, expect } from '@playwright/test';

// Testes básicos da página inicial (12/11/2026, Tito). Não enviam nada.
const WHATSAPP = '5562992062304'; // número usado em todo o site (wa.me)

test('a página inicial abre sem erro no console', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push('console: ' + m.text() + ' ' + (m.location().url || ''));
  });
  const resp = await page.goto('/', { waitUntil: 'load' });
  expect(resp?.status()).toBe(200);
  await page.waitForTimeout(1500);
  expect(erros).toEqual([]);
});

test('os links do menu levam a seções que existem', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  const faltando = await page.evaluate(() =>
    [...new Set([...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((a) => a.getAttribute('href')!))]
      .filter((h) => h.length > 1 && !document.getElementById(h.slice(1))),
  );
  expect(faltando).toEqual([]);
});

test('todos os botões de WhatsApp apontam para o número da VitaliTI', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  const hrefs = await page.$$eval('a[href*="wa.me"], a[href*="whatsapp.com"]', (as) => as.map((a) => (a as HTMLAnchorElement).href));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toContain('wa.me/' + WHATSAPP);
});

test('nada passa da largura da tela', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(1);
});
