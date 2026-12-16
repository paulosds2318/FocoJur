import type { Page } from '@playwright/test';

/** Responde "Confirmar" no pop-up de confirmação que abre antes de sair, excluir, criar etc. */
export async function confirmar(page: Page) {
  await page.locator('dialog[open] button.btn').click();
}
