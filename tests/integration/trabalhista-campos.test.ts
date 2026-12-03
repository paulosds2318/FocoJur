import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Campos trabalhistas e cíveis novos (controle do Jurídico) e o cadastro de pedidos que alimenta o ranking do painel. */
const NUM = '9990077002026580001';
let adminId = '';
let caseId = '';
let civilId = '';
const NUM_CIVIL = '9990077012026580001';

async function limpa() {
  const { db } = await import('@/db');
  const { auditLog } = await import('@/db/schema');
  const { cases, caseLabor, caseLaborClaim, caseCivil } = await import('@/db/schema/case');
  for (const n of [NUM, NUM_CIVIL]) {
    const [c] = await db.select({ id: cases.id }).from(cases).where(eq(cases.number, n));
    if (!c) continue;
    await db.delete(caseLaborClaim).where(eq(caseLaborClaim.caseId, c.id));
    await db.delete(caseLabor).where(eq(caseLabor.caseId, c.id));
    await db.delete(caseCivil).where(eq(caseCivil.caseId, c.id));
    await db.delete(auditLog).where(eq(auditLog.entityId, c.id));
    await db.delete(cases).where(eq(cases.id, c.id));
  }
}

beforeAll(async () => {
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { cases, caseLabor, caseCivil } = await import('@/db/schema/case');
  await limpa();
  adminId = (await db.select().from(user).where(eq(user.role, 'admin')).limit(1))[0].id;
  [{ id: caseId }] = await db.insert(cases).values({ number: NUM, portfolio: 'labor', receivedAt: '2026-03-10' }).returning({ id: cases.id });
  await db.insert(caseLabor).values({ caseId });
  [{ id: civilId }] = await db.insert(cases).values({ number: NUM_CIVIL, portfolio: 'civil' }).returning({ id: cases.id });
  await db.insert(caseCivil).values({ caseId: civilId });
});
afterAll(limpa);

describe('updateLaborFields', () => {
  it('grava os campos e os pedidos escolhidos', async () => {
    const { updateLaborFields } = await import('@/server/case-details');
    const { getLookups } = await import('@/server/lookups');
    const { db } = await import('@/db');
    const { caseLabor } = await import('@/db/schema/case');
    const claims = (await getLookups(['labor_claim'])).labor_claim;
    expect(claims.length).toBeGreaterThanOrEqual(6);
    const res = await updateLaborFields(adminId, caseId, {
      region: 'Nordeste', leadership: 'Fulano', hearingLawyerName: 'Dra. Beltrana', hearingLawyerPhone: '(71) 99999-0000',
      internalize: 'true', appealDeposit: 'offset', sentToFirmAt: '2026-04-02', admissionMonth: '2024-01', dismissalMonth: '2026-02',
    }, [claims[0].id, claims[4].id]);
    expect(res.ok).toBe(true);
    const [row] = await db.select().from(caseLabor).where(eq(caseLabor.caseId, caseId));
    expect(row).toMatchObject({ region: 'Nordeste', internalize: true, appealDeposit: 'offset', sentToFirmAt: '2026-04-02', admissionMonth: '2024-01' });
    const { laborClaimIds } = await import('@/server/case-details');
    expect((await laborClaimIds(caseId)).sort()).toEqual([claims[0].id, claims[4].id].sort());
  });

  it('o painel lê os pedidos do cadastro', async () => {
    const { loadCases } = await import('@/server/indicators');
    const { cases } = (await loadCases('labor'));
    const mine = cases.find((c) => c.received === '2026-03-10' && c.claims?.includes('Danos morais'));
    expect(mine?.claims).toContain('Horas extras');
  });

  it('valida datas, mês e depósito recursal', async () => {
    const { updateLaborFields } = await import('@/server/case-details');
    expect((await updateLaborFields(adminId, caseId, { sentToFirmAt: '31/02/2026' })).ok).toBe(false);
    expect((await updateLaborFields(adminId, caseId, { admissionMonth: '2024-13' })).ok).toBe(false);
    expect((await updateLaborFields(adminId, caseId, { appealDeposit: 'perdido' })).ok).toBe(false);
    expect((await updateLaborFields(adminId, civilId, { region: 'x' })).ok).toBe(false); // só trabalhista
  });

  it('limpar os pedidos remove os vínculos', async () => {
    const { updateLaborFields, laborClaimIds } = await import('@/server/case-details');
    expect((await updateLaborFields(adminId, caseId, {}, [])).ok).toBe(true);
    expect(await laborClaimIds(caseId)).toEqual([]);
  });
});

describe('updateCivilFields (controle do Jurídico)', () => {
  it('grava datas, recebedor e advogado da audiência', async () => {
    const { updateCivilFields } = await import('@/server/case-details');
    const { db } = await import('@/db');
    const { caseCivil } = await import('@/db/schema/case');
    const { getLookups } = await import('@/server/lookups');
    const receiver = (await getLookups(['receiver'])).receiver[0];
    const res = await updateCivilFields(adminId, civilId, { sentToFirmAt: '2026-05-04', legalNotifiedAt: '2026-05-01', receiverId: receiver.id, hearingLawyer: 'Dr. Ciclano' });
    expect(res.ok).toBe(true);
    const [row] = await db.select().from(caseCivil).where(eq(caseCivil.caseId, civilId));
    expect(row).toMatchObject({ sentToFirmAt: '2026-05-04', legalNotifiedAt: '2026-05-01', receiverId: receiver.id, hearingLawyer: 'Dr. Ciclano' });
    expect((await updateCivilFields(adminId, civilId, { legalNotifiedAt: '2026-02-31' })).ok).toBe(false);
  });
});
