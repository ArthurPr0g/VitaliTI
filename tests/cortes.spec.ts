import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

// Caça-cortes como teste (lição de 02/11/2026): texto cortado, vazando ou rolagem lateral.
// Usa o detector da ferramenta da Prog Soluções; se o arquivo não existir neste PC, o teste é pulado.
const DETECTOR_PATH = 'C:\\Apps\\1 - Dev\\Prog Soluções\\3 - Ferramentas\\caca-cortes\\detector.js';
const LARGURAS = [320, 360, 390, 768, 1440];

test.describe('Caça-cortes', () => {
  test.skip(!existsSync(DETECTOR_PATH), 'detector.js não encontrado neste PC');
  // Só no Chromium do computador: as larguras são definidas aqui, não pelo aparelho do projeto.
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || !!isMobile, 'roda uma vez só (chromium-computador)');

  const detector = existsSync(DETECTOR_PATH)
    ? readFileSync(DETECTOR_PATH, 'utf8').replace(/^\s*\/\/.*$/gm, '').trim().replace(/;\s*$/, '')
    : '';

  for (const largura of LARGURAS) {
    test(`página inicial pronta em ${largura}px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/', { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      // Revela os blocos com animação de entrada rolando até o fim e voltando.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(800);
      const r = (await page.evaluate(`(${detector})()`)) as { problemas: unknown[]; rolagemLateral: number };
      expect(r.problemas, JSON.stringify(r.problemas, null, 1)).toHaveLength(0);
      expect(r.rolagemLateral).toBeLessThanOrEqual(1);
    });
  }

  test('tela carregando (dados segurados) em 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.route('**/*', async (route) => {
      const req = route.request();
      const tipo = req.resourceType();
      if (tipo === 'fetch' || tipo === 'xhr' || req.method() === 'POST') {
        await new Promise((r) => setTimeout(r, 6000));
      }
      await route.continue().catch(() => {});
    });
    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForTimeout(1500);
    const r = (await page.evaluate(`(${detector})()`)) as { problemas: unknown[]; rolagemLateral: number };
    expect(r.problemas, JSON.stringify(r.problemas, null, 1)).toHaveLength(0);
    expect(r.rolagemLateral).toBeLessThanOrEqual(1);
  });
});
