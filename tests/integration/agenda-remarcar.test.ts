import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Remarcar direto na Agenda: audiência (data e hora), prazo limite, prazo interno e regras de validação. */
const TAG = 'TESTE-AGENDA';
let adminId = '';
let taskId = '';

async function limpa() {
  const { db } = await import('@/db');
  const { auditLog } = await import('@/db/schema');
  const { task } = await import('@/db/schema/task');
  for (const t of await db.select({ id: task.id }).from(task).where(like(task.title, `${TAG}%`))) {
    await db.delete(auditLog).where(eq(auditLog.entityId, t.id));
    await db.delete(task).where(eq(task.id, t.id));
  }
}

beforeAll(async () => {
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { task } = await import('@/db/schema/task');
  await limpa();
  adminId = (await db.select().from(user).where(eq(user.role, 'admin')).limit(1))[0].id;
  [{ id: taskId }] = await db.insert(task).values({ title: `${TAG} audiência`, dueDate: '2030-06-20', internalDueDate: '2030-06-10', dueTime: '10:00' }).returning({ id: task.id });
});
afterAll(limpa);

describe('rescheduleEvent', () => {
  it('remarca a audiência com data e hora de Brasília', async () => {
    const { rescheduleEvent, agendaFrom } = await import('@/server/agenda');
    expect((await rescheduleEvent(adminId, { kind: 'audiencia', id: taskId, date: '2030-07-02', time: '14:30' })).ok).toBe(true);
    const ev = (await agendaFrom('2030-01-01')).find((e) => e.id === taskId && e.kind === 'audiencia');
    expect(ev?.date).toBe('2030-07-02');
    expect(ev?.time).toBe('14:30');
  });

  it('audiência exige horário', async () => {
    const { rescheduleEvent } = await import('@/server/agenda');
    const r = await rescheduleEvent(adminId, { kind: 'audiencia', id: taskId, date: '2030-07-03', time: '' });
    expect(r.ok).toBe(false);
  });

  it('prazo interno não passa do limite', async () => {
    const { rescheduleEvent } = await import('@/server/agenda');
    expect((await rescheduleEvent(adminId, { kind: 'interno', id: taskId, date: '2030-06-25' })).ok).toBe(false);
    expect((await rescheduleEvent(adminId, { kind: 'interno', id: taskId, date: '2030-06-12' })).ok).toBe(true);
  });

  it('prazo limite não pode ficar antes do interno; com hora opcional', async () => {
    const { rescheduleEvent, agendaFrom } = await import('@/server/agenda');
    expect((await rescheduleEvent(adminId, { kind: 'prazo', id: taskId, date: '2030-06-05' })).ok).toBe(false);
    expect((await rescheduleEvent(adminId, { kind: 'prazo', id: taskId, date: '2030-06-28', time: '16:00' })).ok).toBe(true);
    const ev = (await agendaFrom('2030-01-01')).find((e) => e.id === taskId && e.kind === 'prazo');
    expect(ev?.date).toBe('2030-06-28');
    expect(ev?.time).toBe('16:00');
  });

  it('rejeita data e horário inválidos e grava na Auditoria', async () => {
    const { rescheduleEvent } = await import('@/server/agenda');
    const { db } = await import('@/db');
    const { auditLog } = await import('@/db/schema');
    expect((await rescheduleEvent(adminId, { kind: 'prazo', id: taskId, date: '30/06/2030' })).ok).toBe(false);
    expect((await rescheduleEvent(adminId, { kind: 'prazo', id: taskId, date: '2030-02-31' })).ok).toBe(false);
    expect((await rescheduleEvent(adminId, { kind: 'prazo', id: taskId, date: '2030-06-28', time: '25:99' })).ok).toBe(false);
    expect((await db.select().from(auditLog).where(eq(auditLog.entityId, taskId))).length).toBeGreaterThan(0);
  });
});
