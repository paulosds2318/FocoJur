import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** Aviso por e-mail aos admins: falha ou execução parcial 3 vezes seguidas, no máximo um aviso por 24 h, e DJEN parado. O e-mail é simulado. */
const enviados: { subject: string }[] = [];
vi.mock('@/lib/mail', () => ({
  sendMail: async (_to: unknown, subject: string) => { enviados.push({ subject }); },
  escapeHtml: (s: string) => s,
}));

const NOME = 'teste-alerta';

async function limpa() {
  const { db } = await import('@/db');
  const { appSetting, connectorRun } = await import('@/db/schema/inbox');
  await db.delete(connectorRun).where(eq(connectorRun.connector, NOME));
  await db.delete(appSetting).where(like(appSetting.key, `alert_sent:${NOME}:%`));
}
beforeAll(limpa);
beforeEach(() => { enviados.length = 0; });
afterAll(limpa);

const conectorParcial = () => ({
  name: NOME, isConfigured: () => ({ ok: true as const }),
  fetchSince: async () => ({ items: [], nextCursor: null, errors: ['DJEN 403 para o processo 123'] }),
  toInbox: () => null, toMovement: () => null,
}) as unknown as Parameters<typeof import('@/lib/connectors/runner').runConnector>[0];

describe('aviso de falhas seguidas', () => {
  it('2 execuções parciais não avisam; a 3ª avisa; a 4ª, no mesmo dia, não repete', async () => {
    const { runConnector } = await import('@/lib/connectors/runner');
    await runConnector(conectorParcial(), { enrich: false });
    await runConnector(conectorParcial(), { enrich: false });
    expect(enviados).toHaveLength(0);
    await runConnector(conectorParcial(), { enrich: false });
    expect(enviados).toHaveLength(1);
    expect(enviados[0].subject).toMatch(/falhou 3 vezes seguidas/);
    await runConnector(conectorParcial(), { enrich: false });
    expect(enviados).toHaveLength(1);
  });

  it('o aviso volta depois de 24 h', async () => {
    const { alertAdmins } = await import('@/server/connector-watch');
    const t0 = new Date('2026-12-10T12:00:00Z');
    expect(await alertAdmins(NOME, 'parado', 'a', '<p>a</p>', t0)).toBe('enviado');
    expect(await alertAdmins(NOME, 'parado', 'a', '<p>a</p>', new Date(t0.getTime() + 3_600_000))).toBe('ja-avisado');
    expect(await alertAdmins(NOME, 'parado', 'a', '<p>a</p>', new Date(t0.getTime() + 25 * 3_600_000))).toBe('enviado');
    expect(enviados).toHaveLength(2);
  });

  it('com DJEN_ENABLED=false a vigia do DJEN não cobra nada', async () => {
    const { checkConnectorHealth } = await import('@/server/connector-watch');
    const antes = process.env.DJEN_ENABLED;
    process.env.DJEN_ENABLED = 'false';
    try {
      expect(await checkConnectorHealth()).toMatch(/pausado/);
    } finally {
      if (antes === undefined) delete process.env.DJEN_ENABLED; else process.env.DJEN_ENABLED = antes;
    }
    expect(enviados).toHaveLength(0);
  });
});
