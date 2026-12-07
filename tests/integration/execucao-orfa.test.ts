import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Execução de conector que ficou "em execução" (função cortada pelo tempo limite) é fechada como erro na rodada seguinte. */
const NOME = 'teste-orfa';

async function limpa() {
  const { db } = await import('@/db');
  const { connectorRun } = await import('@/db/schema/inbox');
  await db.delete(connectorRun).where(eq(connectorRun.connector, NOME));
}
beforeAll(limpa);
afterAll(limpa);

describe('execuções órfãs de conector', () => {
  it('fecha como erro a que está aberta há mais de 2 h e preserva a recente', async () => {
    const { db } = await import('@/db');
    const { connectorRun } = await import('@/db/schema/inbox');
    const { runConnector } = await import('@/lib/connectors/runner');
    const horas = (h: number) => new Date(Date.now() - h * 3600_000);
    const [velha] = await db.insert(connectorRun).values({ connector: NOME, status: 'running', startedAt: horas(3) }).returning({ id: connectorRun.id });
    const [recente] = await db.insert(connectorRun).values({ connector: NOME, status: 'running', startedAt: horas(0.2) }).returning({ id: connectorRun.id });

    const conector = {
      name: NOME, isConfigured: () => ({ ok: true as const }),
      fetchSince: async () => ({ items: [], nextCursor: null }),
      toInbox: () => null, toMovement: () => null,
    } as unknown as Parameters<typeof runConnector>[0];
    await runConnector(conector, { enrich: false });

    const [v] = await db.select().from(connectorRun).where(eq(connectorRun.id, velha.id));
    const [r] = await db.select().from(connectorRun).where(eq(connectorRun.id, recente.id));
    expect(v.status).toBe('error');
    expect(v.finishedAt).not.toBeNull();
    expect(v.error).toMatch(/Interrompida/);
    expect(r.status).toBe('running'); // pode estar rodando de verdade
  });
});
