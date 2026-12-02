import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Melhorias pedidas em 02/12/2026: reserva, partes, civil, audiência na tarefa, agenda, acompanhamento, alertas com aviso. */
const TAG = 'TESTE-MEL';
const NUM = '99870000000000000001';
const NUM_IGN = '99870000000000000002';
let adminId = '';
let caseId = '';
const TASK_BASE = { typeId: '', bucketId: '', internalDueDate: '', dueTime: '', ownerId: '', assigneeIds: '', reviewerId: '', movementId: '' };

async function limpa() {
  const { db } = await import('@/db');
  const { cases, caseCivil, caseParty, caseProcon, rentalLink } = await import('@/db/schema/case');
  const { movement } = await import('@/db/schema/movement');
  const { inboxItem } = await import('@/db/schema/inbox');
  const { task } = await import('@/db/schema/task');
  await db.delete(movement).where(like(movement.externalId, `${TAG}%`));
  await db.delete(inboxItem).where(like(inboxItem.caseNumber, '998700000000000000%'));
  const rows = await db.select({ id: cases.id }).from(cases).where(like(cases.number, '998700000000000000%'));
  for (const r of rows) {
    await db.delete(task).where(eq(task.caseId, r.id));
    await db.delete(caseParty).where(eq(caseParty.caseId, r.id));
    await db.delete(rentalLink).where(eq(rentalLink.caseId, r.id));
    await db.delete(caseCivil).where(eq(caseCivil.caseId, r.id));
    await db.delete(caseProcon).where(eq(caseProcon.caseId, r.id));
  }
  await db.delete(cases).where(like(cases.number, '998700000000000000%'));
}

beforeAll(async () => {
  await limpa();
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { cases, caseCivil } = await import('@/db/schema/case');
  adminId = (await db.select().from(user).where(eq(user.role, 'admin')).limit(1))[0].id;
  [{ id: caseId }] = await db.insert(cases).values({ number: NUM, portfolio: 'civil', monitoring: true }).returning({ id: cases.id });
  await db.insert(caseCivil).values({ caseId });
});
afterAll(async () => {
  await limpa();
  const { pool } = await import('@/db');
  await pool.end();
});

describe('contrato ou reserva', () => {
  it('aceita contrato (POA004871-26) e reserva (R0040623-26); recusa o resto', async () => {
    const { addRental } = await import('@/server/case-details');
    const base = { store: '', plate: '', vehicleModel: '', rentalType: '' };
    expect(await addRental(adminId, caseId, { ...base, contractCode: 'poa004871-26' })).toEqual({ ok: true });
    expect(await addRental(adminId, caseId, { ...base, contractCode: 'R0040623-26' })).toEqual({ ok: true });
    const dup = await addRental(adminId, caseId, { ...base, contractCode: 'R0040623-26' });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toContain('reserva');
    expect((await addRental(adminId, caseId, { ...base, contractCode: 'X123' })).ok).toBe(false);
  });
});

describe('partes e campos cíveis', () => {
  it('edita a parte que já existe e audita; Foco já entra como ré ao criar o processo', async () => {
    const { addParty, updateParty } = await import('@/server/case-details');
    const { db } = await import('@/db');
    const { caseParty } = await import('@/db/schema/case');
    expect((await addParty(adminId, caseId, { role: 'plaintiff', name: 'Fulano', document: '', lawyerName: '' })).ok).toBe(true);
    const [p] = await db.select().from(caseParty).where(eq(caseParty.caseId, caseId));
    expect((await updateParty(adminId, caseId, p.id, { role: 'plaintiff', name: 'Fulano de Tal', document: '123', lawyerName: 'Dra. X' })).ok).toBe(true);
    const [after] = await db.select().from(caseParty).where(eq(caseParty.id, p.id));
    expect(after).toMatchObject({ name: 'Fulano de Tal', document: '123', lawyerName: 'Dra. X' });
    expect((await updateParty(adminId, caseId, p.id, { role: 'plaintiff', name: '  ', document: '', lawyerName: '' })).ok).toBe(false);

    const { createCase, caseFormSchema } = await import('@/server/cases');
    const parsed = caseFormSchema.parse({ number: NUM_IGN, portfolio: 'procon', plaintiff: 'Beltrano', systemId: '', courtTypeId: '', state: '', city: '', court: '', ownerId: '', receivedAt: '', citedAt: '', costCenter: '', details: '', subjectId: '', claimId: '', prognosis: '', riskTotal: '', riskMaterial: '', riskMoral: '', claimValue: '', contractCode: '' });
    const novo = await createCase(adminId, parsed);
    expect(novo.ok).toBe(true);
    if (novo.ok) {
      const partes = await db.select().from(caseParty).where(eq(caseParty.caseId, novo.id));
      expect(partes.map((x) => `${x.role}:${x.name}`).sort()).toEqual(['defendant:FOCO ALUGUEL DE CARROS S/A', 'plaintiff:Beltrano']);
    }
  });

  it('salva origem da reserva, contrato assinado, objeto secundário e motivo do 404 sem mexer no resto', async () => {
    const { updateCivilFields } = await import('@/server/case-details');
    const { db } = await import('@/db');
    const { caseCivil } = await import('@/db/schema/case');
    expect((await updateCivilFields(adminId, caseId, { contractSigned: 'true', negative404Reason: 'No show fake' })).ok).toBe(true);
    let [c] = await db.select().from(caseCivil).where(eq(caseCivil.caseId, caseId));
    expect(c).toMatchObject({ contractSigned: true, negative404Reason: 'No show fake', subjectId: null });
    expect((await updateCivilFields(adminId, caseId, { contractSigned: '' })).ok).toBe(true);
    [c] = await db.select().from(caseCivil).where(eq(caseCivil.caseId, caseId));
    expect(c.contractSigned).toBeNull();
    expect(c.negative404Reason).toBe('No show fake'); // campo que não veio no formulário não muda
  });
});

describe('tarefa de audiência', () => {
  it('guarda a data e hora literais da audiência (horário de Brasília) e ela aparece na agenda', async () => {
    const { createTask } = await import('@/server/tasks');
    const { db } = await import('@/db');
    const { task } = await import('@/db/schema/task');
    const { agendaFrom } = await import('@/server/agenda');
    const r = await createTask(adminId, { ...TASK_BASE, title: `${TAG} Audiência de conciliação`, caseId, dueDate: '2030-05-20', hearingAt: '2030-05-21T14:30' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [t] = await db.select().from(task).where(eq(task.id, r.id));
    expect(t.hearingAt?.toISOString()).toBe('2030-05-21T17:30:00.000Z');
    const ev = (await agendaFrom('2030-05-01')).filter((e) => e.title.startsWith(TAG));
    expect(ev.map((e) => `${e.kind}:${e.date}:${e.time ?? ''}`)).toEqual(['prazo:2030-05-20:', 'audiencia:2030-05-21:14:30']);
    expect((await createTask(adminId, { ...TASK_BASE, title: `${TAG} inválida`, caseId, dueDate: '2030-05-20', hearingAt: 'lixo' })).ok).toBe(false);
  });
});

describe('acompanhamento semanal e quinzenal', () => {
  it('a próxima data é sempre dia útil; parar limpa; "já acompanhei" agenda a próxima', async () => {
    const { addInboxItem, setFollowUp, completeFollowUp } = await import('@/server/inbox');
    const { isBusinessDay } = await import('@/lib/deadlines');
    const { getHolidaySet } = await import('@/server/tasks');
    const { db } = await import('@/db');
    const { inboxItem } = await import('@/db/schema/inbox');
    const it = await addInboxItem({ source: 'manual', caseNumber: '99870000000000000003' });
    if (!it.ok || !it.id) throw new Error('item');
    const holidays = await getHolidaySet();
    const w = await setFollowUp(adminId, it.id, 'weekly');
    expect(w.ok && w.next && isBusinessDay(w.next, holidays)).toBe(true);
    const q = await setFollowUp(adminId, it.id, 'biweekly');
    expect(q.ok && q.next && q.next > (w.ok ? w.next! : '')).toBe(true);
    const d = await completeFollowUp(adminId, it.id);
    expect(d.ok && d.next && isBusinessDay(d.next, holidays)).toBe(true);
    await setFollowUp(adminId, it.id, null);
    const [row] = await db.select().from(inboxItem).where(eq(inboxItem.id, it.id));
    expect(row).toMatchObject({ followUpEvery: null, followUpNext: null });
    expect((await completeFollowUp(adminId, it.id)).ok).toBe(false);
  });
});

describe('alerta com aviso', () => {
  it('atualização de processo ENCERRADO vira alerta marcado como encerrado', async () => {
    const { db } = await import('@/db');
    const { cases } = await import('@/db/schema/case');
    const { movement } = await import('@/db/schema/movement');
    const { ingestMovement } = await import('@/server/movements');
    await db.update(cases).set({ closedAt: '2026-11-16', monitoring: false }).where(eq(cases.id, caseId));
    const r = await ingestMovement({ source: 'djen', externalId: `${TAG}-enc`, caseNumber: NUM, occurredAt: new Date('2026-12-02T15:00:00Z'), rawText: 'Intimação depois do encerramento do processo.' });
    expect(r).toMatchObject({ created: true, linked: true });
    const [m] = await db.select().from(movement).where(eq(movement.externalId, `${TAG}-enc`));
    expect(m).toMatchObject({ flag: 'closed_case', triageStatus: 'pending', caseId });
    expect(m.flagNote).toContain('16/11/2026');
    // monitoramento desligado à mão (não encerrado) continua sem alerta
    await db.update(cases).set({ closedAt: null, monitoring: false }).where(eq(cases.id, caseId));
    expect(await ingestMovement({ source: 'djen', externalId: `${TAG}-off`, caseNumber: NUM, occurredAt: new Date(), rawText: 'Outra intimação qualquer.' })).toMatchObject({ created: false, skipped: 'monitoring_off' });
  });

  it('número IGNORADO antes não volta como "Novo": a publicação vira alerta marcado', async () => {
    const { db } = await import('@/db');
    const { inboxItem } = await import('@/db/schema/inbox');
    const { movement } = await import('@/db/schema/movement');
    const { cases, caseParty } = await import('@/db/schema/case');
    const { addInboxItem } = await import('@/server/inbox');
    // o processo de teste de cima foi criado para o outro número; aqui usamos um número sem processo
    const ign = '99870000000000000004';
    const [item] = await db.insert(inboxItem).values({ source: 'projuris_api', caseNumber: ign, status: 'discarded' }).returning({ id: inboxItem.id });
    expect(item.id).toBeTruthy();
    const r = await addInboxItem({
      source: 'projuris_api', caseNumber: ign, externalId: `${TAG}-nova-dist`,
      payload: { publications: [{ id: `${TAG}-pub-ign`, data: '2026-12-02', tipo: 'Publicação', orgao: 'TJ', texto: 'Texto novo de publicação de processo que foi ignorado antes.', link: '' }] },
    });
    expect(r).toMatchObject({ ok: true, skipped: true });
    expect(await db.select().from(inboxItem).where(eq(inboxItem.caseNumber, ign))).toHaveLength(1); // nenhum item "Novo"
    const [m] = await db.select().from(movement).where(eq(movement.externalId, `${TAG}-pub-ign`));
    expect(m).toMatchObject({ flag: 'discarded_number', caseId: null, triageStatus: 'pending' });
    expect(m.flagNote).toContain('ignorado');
    expect(m.occurredAt.toISOString()).toBe('2026-12-02T03:00:00.000Z'); // data da publicação em horário de Brasília
    void cases; void caseParty;
  });
});
