import { defineConfig, devices } from '@playwright/test';

// Testes do site da VitaliTI (12/11/2026, Tito). Rodam contra o site no ar por padrão.
// Local: na raiz, `npx serve -p 4321 .`; aqui em tests/, `BASE_URL=http://localhost:4321 npx playwright test`.
// Não enviam formulário, não fazem login e não mexem em dados.
// WebKit entra de propósito: o bug do carrossel (12/11/2026) só aparecia no Safari/iPhone.
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: 1,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL || 'https://www.vitalitisolucoes.com.br' },
  projects: [
    { name: 'webkit-celular', use: { ...devices['iPhone 15'] } },
    { name: 'webkit-computador', use: { ...devices['Desktop Safari'] } },
    { name: 'chromium-celular', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'chromium-computador', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
});
