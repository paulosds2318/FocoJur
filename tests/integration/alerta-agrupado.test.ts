import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TAG = 'TESTE-AGRUP';
const NUM = '99860000000000000001';

async function limpa() {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  const { movement } = await import('@/db/schema/movement');
  await db.delete(movement).where(like(movement.externalId, `${TAG}%`));
  await db.delete(cases).where(eq(cases.number, NUM));
}
beforeAll(limpa);
afterAll(limpa);

describe('Alertas: um alerta por processo, com as atualizações novas agrupadas nele', () => {
  it('3 atualizações pendentes do mesmo processo viram 1 alerta; decidir vale para todas', async () => {
    const { db } = await import('@/db');
    const { cases } = await import('@/db/schema/case');
    const { movement } = await import('@/db/schema/movement');
    const { user } = await import('@/db/schema');
    const { ingestMovement, discardMovements } = await import('@/server/movements');
    const { getAlert, listAlerts, alertTotals } = await import('@/server/alerts');
    const [actor] = await db.select({ id: user.id }).from(user).limit(1);
    await db.insert(cases).values({ number: NUM, portfolio: 'civil', monitoring: true });
    const antes = (await alertTotals()).pending;
    const base = { source: 'djen' as const, caseNumber: NUM };
    for (const [i, t] of ['Intimação para apresentar contestação no prazo legal de quinze dias.', 'Designada audiência de conciliação para o dia 10/12/2026 às 14h.', 'Juntada de petição da parte autora com documentos novos.'].entries())
      await ingestMovement({ ...base, externalId: `${TAG}-${i}`, occurredAt: new Date(`2026-11-2${i}T15:00:00Z`), rawText: t });

    const todos = await db.select().from(movement).where(like(movement.externalId, `${TAG}%`));
    expect(todos).toHaveLength(3);
    const maisRecente = todos.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
    const rep = await getAlert(maisRecente.id);
    expect(rep?.groupCount).toBe(3);
    expect(rep?.rawText).toContain('Juntada'); // a mais recente representa o alerta
    expect((await alertTotals()).pending).toBe(antes + 1);
    // na lista de pendentes só o representante aparece (os outros dois ficam dentro do alerta)
    const pagina = await listAlerts({ view: 'pending' }, { page: 1 });
    const ids = new Set(pagina.rows.map((r) => r.id));
    expect(todos.filter((m) => ids.has(m.id)).every((m) => m.id === maisRecente.id)).toBe(true);
    const lista = [{ id: maisRecente.id }];

    await discardMovements(actor.id, [lista[0].id], 'Sem providência');
    const rows = await db.select().from(movement).where(like(movement.externalId, `${TAG}%`));
    expect(rows.every((m) => m.triageStatus === 'discarded')).toBe(true);
    expect(rows.filter((m) => m.groupedWith === lista[0].id)).toHaveLength(2);
    expect((await alertTotals()).pending).toBe(antes);
  });
});

describe('Alertas: tipos que a tela usa', () => {
  it('firstArrivedAt e arrivedAt chegam como Date (a tela chama toLocaleDateString)', async () => {
    const { listAlerts } = await import('@/server/alerts');
    const { ingestMovement } = await import('@/server/movements');
    // o teste cria o próprio alerta pendente (num banco limpo, como o do CI, não existe nenhum)
    await ingestMovement({ source: 'djen', caseNumber: NUM, externalId: `${TAG}-tipos`, occurredAt: new Date('2026-12-01T15:00:00Z'), rawText: 'Publicação para conferir os tipos de data da lista.' });
    const { rows } = await listAlerts({ view: 'pending' }, { page: 1 });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.arrivedAt).toBeInstanceOf(Date);
      expect(r.firstArrivedAt).toBeInstanceOf(Date);
    }
  });
});
