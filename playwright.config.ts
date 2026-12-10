import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  // o servidor de desenvolvimento compila cada rota na primeira visita: dá mais folga às verificações para não gerar falha falsa
  expect: { timeout: 15_000 },
  workers: 1,
  // apaga ao fim o que os testes de tela criaram (processos manuais e tarefas de teste); E2E_KEEP_DATA=1 desliga
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  // storageState: o tour de boas-vindas não abre sozinho nos testes (abriria sobre as telas de usuários novos)
  use: { baseURL: 'http://localhost:3100', storageState: { cookies: [], origins: [{ origin: 'http://localhost:3100', localStorage: [{ name: 'focojur-tour-off', value: '1' }] }] } },
  webServer: { command: 'pnpm dev', url: 'http://localhost:3100/login', reuseExistingServer: true, timeout: 120_000 },
});
