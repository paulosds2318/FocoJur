import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** O mesmo andamento vindo do DJEN, do Projuris e do portal vira um alerta só; as outras fontes ficam registradas em "também recebido por". */
const TAG = 'TESTE-DEDUP';
const NUM = '99860000000000000077';
const CORPO = 'Vistos, etc. Trata-se de ação de dano moral e material, visando à gratuidade da justiça, inversão do ônus da prova. De plano, reservo a apreciação da gratuidade da justiça para após a contestação. Cite-se a ré para responder no prazo legal.';
const DJEN = `PODER JUDICIÁRIO TRIBUNAL DE JUSTIÇA 23º JUIZADO ESPECIAL CÍVEL Processo 0093585-91.2024.8.04.1000 AUTOR: FULANO RÉU: FOCO ALUGUEL ${CORPO} Manaus, 02/02/2026.`;
const PROJURIS = `Publicação \nProcesso: 0093585-91.2024.8.04.1000 \nÓrgão: 23º Juizado Especial Cível \nTipo de comunicação: Intimação \nParte: FULANO \nConteúdo: ${CORPO}`;
const PORTAL = `Movimentação 02/02/2026 Despacho: ${CORPO}`;

async function limpa() {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  const { movement } = await import('@/db/schema/movement');
  await db.delete(movement).where(like(movement.externalId, `${TAG}%`));
  await db.delete(cases).where(eq(cases.number, NUM));
}
beforeAll(async () => {
  await limpa();
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  await db.insert(cases).values({ number: NUM, portfolio: 'civil', monitoring: true });
});
afterAll(limpa);

describe('deduplicação entre fontes', () => {
  it('DJEN, Projuris (data 2 dias depois) e portal viram um único andamento', async () => {
    const { db } = await import('@/db');
    const { movement } = await import('@/db/schema/movement');
    const { ingestMovement } = await import('@/server/movements');
    const a = await ingestMovement({ source: 'djen', externalId: `${TAG}-djen`, caseNumber: NUM, occurredAt: new Date('2026-02-02T15:00:00Z'), rawText: DJEN });
    expect(a.created).toBe(true);
    const b = await ingestMovement({ source: 'projuris', externalId: `${TAG}-proj`, caseNumber: NUM, occurredAt: new Date('2026-02-04T15:00:00Z'), rawText: PROJURIS });
    expect(b.created).toBe(false);
    expect(b.id).toBe(a.id);
    const c = await ingestMovement({ source: 'portal', externalId: `${TAG}-portal`, caseNumber: NUM, occurredAt: new Date('2026-02-02T12:00:00Z'), rawText: PORTAL });
    expect(c.created).toBe(false);
    expect(c.id).toBe(a.id);
    const rows = await db.select().from(movement).where(like(movement.externalId, `${TAG}%`));
    expect(rows).toHaveLength(1);
    expect([...rows[0].alsoSeen].sort()).toEqual(['portal', 'projuris']);
  });

  it('a mesma fonte repetida não entra em "também recebido por"', async () => {
    const { db } = await import('@/db');
    const { movement } = await import('@/db/schema/movement');
    const { ingestMovement } = await import('@/server/movements');
    await ingestMovement({ source: 'djen', externalId: `${TAG}-djen-2`, caseNumber: NUM, occurredAt: new Date('2026-02-02T15:00:00Z'), rawText: DJEN });
    const [row] = await db.select().from(movement).where(like(movement.externalId, `${TAG}%`));
    expect(row.alsoSeen).not.toContain('djen');
  });

  it('texto realmente diferente continua sendo outro andamento', async () => {
    const { ingestMovement } = await import('@/server/movements');
    const r = await ingestMovement({ source: 'portal', externalId: `${TAG}-outro`, caseNumber: NUM, occurredAt: new Date('2026-02-03T12:00:00Z'), rawText: 'Designada audiência de conciliação para o dia 10/12/2026 às 14h, por videoconferência. Intimem-se as partes por seus advogados.' });
    expect(r.created).toBe(true);
  });
});
