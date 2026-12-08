import { test, expect, type Page } from '@playwright/test';

// Carrossel "Quem confia na Vitaliti" (#clientes, .cli-feed > .cli-track).
// Regressão de 12/11/2026 (commit cc4613d): no Safari/iPhone a faixa (width:max-content) era medida
// pela largura natural das fotos (800 a 1224px) e não pelo flex-basis dos cartões: ~37.700px em vez
// de ~13.000px. O translateX(-50%) da animação (90s) passava do fim dos cartões e a seção ficava
// vazia por ~30s a cada volta. A correção dá width explícito aos cartões (340px; 78vw no celular).
// Estes testes rodam em WebKit e Chromium, celular e computador (ver playwright.config.ts).

async function abrirCarrossel(page: Page) {
  await page.goto('/', { waitUntil: 'load' });
  const faixa = page.locator('.cli-track');
  await expect(faixa).toHaveCount(1);
  // A faixa está sempre em movimento (nunca "estável" para o Playwright): rola pela seção.
  await page.evaluate(() => document.getElementById('clientes')?.scrollIntoView({ block: 'center' }));
  // O bug só aparece depois que as fotos carregam (é a largura natural delas que estragava a conta).
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll<HTMLImageElement>('.cli-track img')];
      return imgs.length > 0 && imgs.every((i) => i.complete);
    },
    null,
    { timeout: 30_000 },
  );
}

test.describe('Carrossel de clientes', () => {
  test('todas as fotos dos cartões carregam', async ({ page }) => {
    await abrirCarrossel(page);
    const quebradas = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLImageElement>('.cli-track img')]
        .filter((i) => !(i.naturalWidth > 0))
        .map((i) => i.getAttribute('src')),
    );
    expect(quebradas, 'fotos que não carregaram').toEqual([]);
  });

  test('a faixa tem a largura da soma dos cartões (não a das fotos)', async ({ page }) => {
    await abrirCarrossel(page);
    const m = await page.evaluate(() => {
      const t = document.querySelector<HTMLElement>('.cli-track')!;
      const cartoes = [...t.children] as HTMLElement[];
      const gap = parseFloat(getComputedStyle(t).columnGap) || 0;
      const larguras = cartoes.map((c) => c.getBoundingClientRect().width);
      const soma = larguras.reduce((a, b) => a + b, 0) + gap * (cartoes.length - 1);
      const copia2 = cartoes.findIndex((c) => c.getAttribute('aria-hidden') === 'true');
      return {
        faixa: t.getBoundingClientRect().width,
        soma,
        n: cartoes.length,
        copia2,
        larguras,
        tela: window.innerWidth,
      };
    });
    console.log(`faixa=${Math.round(m.faixa)}px soma=${Math.round(m.soma)}px cartoes=${m.n} tela=${m.tela}px`);

    // Lista em duas cópias iguais (a 2ª com aria-hidden), senão o loop não fecha.
    expect(m.n % 2, 'nº de cartões deve ser par (2 cópias)').toBe(0);
    expect(m.copia2, 'a 2ª cópia começa na metade').toBe(m.n / 2);

    // Cada cartão com a largura combinada: 340px no computador, 78vw no celular (<= 640px).
    const esperado = m.tela <= 640 ? m.tela * 0.78 : 340;
    for (const w of m.larguras) expect(Math.abs(w - esperado)).toBeLessThanOrEqual(2);

    // A faixa deve medir a soma dos cartões + espaços (tolerância de 1%).
    // No bug do Safari ela media ~2,9x isso (~37.700px).
    expect(Math.abs(m.faixa - m.soma) / m.soma, 'faixa x soma dos cartões').toBeLessThanOrEqual(0.01);
  });

  test('sempre há cartões na tela em toda a volta da animação', async ({ page }) => {
    await abrirCarrossel(page);
    const r = await page.evaluate(() => {
      const t = document.querySelector<HTMLElement>('.cli-track')!;
      const feed = document.querySelector<HTMLElement>('.cli-feed')!;
      const anims = t.getAnimations();
      if (!anims.length) return { erro: 'faixa sem animação' };
      const anim = anims[0];
      const dur = Number(anim.effect?.getComputedTiming().duration) || 90_000;
      anim.pause();
      const cartoes = [...t.children] as HTMLElement[];
      const f = feed.getBoundingClientRect();
      const esq = Math.max(0, f.left);
      const dir = Math.min(window.innerWidth, f.right);
      const pontos: { s: number; cobertura: number; visiveis: number }[] = [];
      // A cada 2,5% da volta (de 0 a 97,5%), inclusive o trecho final que ficava vazio no iPhone.
      for (let i = 0; i < 40; i++) {
        anim.currentTime = (dur * i) / 40;
        let coberto = 0;
        let visiveis = 0;
        for (const c of cartoes) {
          const b = c.getBoundingClientRect();
          const l = Math.max(b.left, esq);
          const rr = Math.min(b.right, dir);
          if (rr > l) {
            coberto += rr - l;
            visiveis++;
          }
        }
        pontos.push({ s: Math.round((dur * i) / 40 / 100) / 10, cobertura: coberto / (dir - esq), visiveis });
      }
      // Emenda do loop: no fim (-50%) a 2ª cópia tem de estar onde a 1ª estava no início.
      anim.currentTime = 0;
      const inicio = cartoes[0].getBoundingClientRect().left;
      anim.currentTime = dur - 1;
      const meio = cartoes.length / 2;
      const fim = cartoes[meio].getBoundingClientRect().left;
      const gap = parseFloat(getComputedStyle(t).columnGap) || 0;
      return { dur, pontos, emenda: Math.abs(fim - inicio), gap };
    });
    expect(r, 'erro ao ler a animação').not.toHaveProperty('erro');
    const { dur, pontos, emenda, gap } = r as { dur: number; pontos: any[]; emenda: number; gap: number };
    expect(dur).toBeGreaterThan(10_000);

    const vazios = pontos.filter((p) => p.visiveis === 0 || p.cobertura < 0.6);
    console.log(
      'cobertura mínima: ' + Math.round(Math.min(...pontos.map((p) => p.cobertura)) * 100) + '%; ' +
        'vazios: ' + (vazios.map((p) => `${p.s}s`).join(', ') || 'nenhum'),
    );
    expect(vazios, 'momentos da animação com a seção vazia ou quase vazia').toEqual([]);

    // Emenda sem salto visível: diferença de meio espaço entre cartões (gap/2), com folga.
    expect(emenda, 'salto na emenda do loop (px)').toBeLessThanOrEqual(gap / 2 + 4);
  });
});
