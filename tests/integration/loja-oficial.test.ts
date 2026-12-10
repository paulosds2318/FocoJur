import 'dotenv/config';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** A loja gravada no processo é o código da loja oficial (POA10) quando o texto casa; senão fica o texto original (nunca se perde). */
const PREFIX = '9993';
let adminId: string;

async function limpa() {
  const { db } = await import('@/db');
  const { cases, caseCivil, caseLabor, caseProcon, caseParty } = await import('@/db/schema/case');
  const rows = await db.select({ id: cases.id }).from(cases).where(like(cases.number, `${PREFIX}%`));
  for (const r of rows) {
    await db.delete(caseCivil).where(eq(caseCivil.caseId, r.id));
    await db.delete(caseLabor).where(eq(caseLabor.caseId, r.id));
    await db.delete(caseProcon).where(eq(caseProcon.caseId, r.id));
    await db.delete(caseParty).where(eq(caseParty.caseId, r.id));
  }
  await db.delete(cases).where(like(cases.number, `${PREFIX}%`));
}

beforeAll(async () => {
  await limpa();
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { lookup } = await import('@/db/schema/lookups');
  const [a] = await db.select().from(user).where(eq(user.role, 'admin')).limit(1);
  adminId = a.id;
  // garante a loja usada no teste (o seed completo cadastra as 21)
  const [ja] = await db.select({ id: lookup.id }).from(lookup).where(and(eq(lookup.type, 'store'), eq(lookup.label, 'Porto Alegre (POA10)'))).limit(1);
  if (!ja) await db.insert(lookup).values({ type: 'store', code: 'porto_alegre_poa10', label: 'Porto Alegre (POA10)', sort: 0 });
});
afterAll(limpa);

describe('loja oficial', () => {
  it('createCase traduz POA / Porto Alegre para POA10 e mantém o que não reconhece', async () => {
    const { createCase } = await import('@/server/cases');
    const { db } = await import('@/db');
    const { cases } = await import('@/db/schema/case');
    const base = { systemId: null, courtTypeId: null, state: null, city: null, court: null, ownerId: null, receivedAt: null, citedAt: null, details: null, plaintiff: null, subjectId: null, claimId: null, prognosis: null, riskTotal: null, riskMaterial: null, riskMoral: null, claimValue: null, contractCode: null, portfolio: 'procon' };
    const stamp = String(Date.now()).slice(-9);
    const casos: [string, string, string | null][] = [
      [`${PREFIX}${stamp}1`, 'poa', 'POA10'],
      [`${PREFIX}${stamp}2`, 'Porto Alegre', 'POA10'],
      [`${PREFIX}${stamp}3`, 'Manaus', 'MANAUS'],
      [`${PREFIX}${stamp}4`, '', null],
    ];
    for (const [number, costCenter] of casos.map(([n, c]) => [n, c] as const)) {
      const r = await createCase(adminId, { ...base, number, costCenter: costCenter || null } as never);
      expect(r.ok).toBe(true);
    }
    for (const [number, , esperado] of casos) {
      const [c] = await db.select({ cc: cases.costCenter }).from(cases).where(eq(cases.number, number));
      expect(c?.cc ?? null).toBe(esperado);
    }
  });
});
