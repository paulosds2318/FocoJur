import { expect, test } from '@playwright/test';
import { confirmar } from './confirmar';

test('tema escuro persiste e "Sair" do menu do perfil encerra a sessão', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name=email]', 'admin@focojur.local');
  await page.fill('input[name=password]', 'AdminSenha2026');
  await page.click('button[type=submit]');
  await page.waitForURL(/inicio/);

  const html = page.locator('html');
  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('button', { name: 'Escuro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(18, 18, 20)');

  // continua escuro em outra tela, sem piscar no claro
  await page.goto('/processos');
  await expect(html).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('button', { name: 'Claro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(246, 246, 247)');

  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await confirmar(page);
  await page.waitForURL(/login/);
  await page.goto('/inicio');
  await page.waitForURL(/login/); // sem sessão, volta ao login
});
