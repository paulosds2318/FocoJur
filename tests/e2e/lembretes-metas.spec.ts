import { expect, test } from '@playwright/test';

test('Início: lembrete do dia em pop-up e Agenda com filtros; Painel: metas em pop-up no topo', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name=email]', 'admin@focojur.local');
  await page.fill('input[name=password]', 'AdminSenha2026');
  await page.click('button[type=submit]');
  await page.waitForURL(/inicio/);
  await expect(page.getByText('Runtime Error')).toHaveCount(0);

  // Agenda: resumo e filtros
  await expect(page.getByLabel('Resumo da agenda')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hoje', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tudo' }).click();
  await expect(page.getByRole('button', { name: 'Tudo' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Só os meus').check();
  await expect(page.getByText(/compromisso\(s\) em/)).toBeVisible();

  // Lembretes: o botão sempre existe; se houver itens, o pop-up abriu sozinho uma vez e "Entendi" fecha
  const dialog = page.getByRole('dialog', { name: 'Lembretes do dia' });
  if (await dialog.isVisible()) {
    await page.getByRole('button', { name: 'Entendi' }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(dialog).toBeHidden(); // não repete no mesmo dia
  }
  await page.getByRole('button', { name: /^Lembretes/ }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // Painel de Contencioso: Metas abre em pop-up no topo e a seção de configuração do rodapé sumiu
  await page.goto('/paineis/contencioso');
  await expect(page.getByRole('heading', { name: 'Configuração' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Metas' }).click();
  const metas = page.getByRole('dialog', { name: /Metas de fechamento/ });
  await expect(metas).toBeVisible();
  await expect(metas.getByLabel(/Estoque/)).toBeVisible();
  await expect(metas.getByRole('button', { name: 'Salvar metas' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Diárias' }).click();
  await expect(page.getByRole('dialog', { name: /Diárias/ }).getByRole('button', { name: 'Salvar diárias' })).toBeVisible();
});
