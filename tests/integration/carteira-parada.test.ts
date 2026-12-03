import 'dotenv/config';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Carteira parada: 30 dias sem movimentação, igual para todas as carteiras; processo aguardando sentença não conta. */
const N = { velho: '9990088002026580001', aguardando: '9990088012026580001', concluso: '9990088022026580001', recente: '9990088032026580001', encerrado: '9990088042026580001', trabalhista: '9990088052026580001' };
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000);
let baseline = 0;

async function limpa() {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  await db.delete(cases).where(inArray(cases.number, Object.values(N)));
}

beforeAll(async () => {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  const { lookup } = await import('@/db/schema/lookups');
  const { staleCaseCount } = await import('@/server/cases');
  await limpa();
  baseline = await staleCaseCount();
  const status = async (label: string) => (await db.select({ id: lookup.id }).from(lookup).where(eq(lookup.label, label)))[0]?.id ?? null;
  const aguardando = await status('Aguardando sentença');
  const concluso = await status('CONCLUSO P/SENTENÇA');
  expect(aguardando).not.toBeNull();
  expect(concluso).not.toBeNull();
  await db.insert(cases).values([
    { number: N.velho, portfolio: 'civil', lastMovementAt: daysAgo(40) },
    { number: N.aguardando, portfolio: 'civil', lastMovementAt: daysAgo(40), statusId: aguardando },
    { number: N.concluso, portfolio: 'civil', lastMovementAt: daysAgo(40), statusId: concluso },
    { number: N.recente, portfolio: 'civil', lastMovementAt: daysAgo(5) },
    { number: N.encerrado, portfolio: 'civil', lastMovementAt: daysAgo(40), closedAt: '2026-01-10' },
    { number: N.trabalhista, portfolio: 'labor', lastMovementAt: daysAgo(31) },
  ]);
});
afterAll(limpa);

describe('carteira parada', () => {
  it('filtro, selo e contagem seguem a mesma regra', async () => {
    const { searchCases, staleCaseCount } = await import('@/server/cases');
    const { rows } = await searchCases({ monitoring: 'stale', status: 'all' }, { all: true });
    const mine = rows.filter((r) => Object.values(N).includes(r.number));
    // parados: o antigo (cível) e o trabalhista; ficam fora aguardando sentença, concluso p/ sentença, recente e encerrado
    expect(mine.map((r) => r.number).sort()).toEqual([N.velho, N.trabalhista].sort());
    expect(mine.every((r) => r.stale)).toBe(true);
    expect(await staleCaseCount()).toBe(baseline + 2);
  });

  it('o selo aparece só nos parados quando a lista traz todos', async () => {
    const { searchCases } = await import('@/server/cases');
    const { rows } = await searchCases({ status: 'all' }, { all: true });
    const by = (n: string) => rows.find((r) => r.number === n)?.stale;
    expect([by(N.velho), by(N.trabalhista)]).toEqual([true, true]);
    expect([by(N.aguardando), by(N.concluso), by(N.recente), by(N.encerrado)]).toEqual([false, false, false, false]);
  });
});
