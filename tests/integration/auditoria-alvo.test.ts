import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** 30/11/2026: a Auditoria diz DE QUEM / DE QUÊ foi cada alteração (nome do usuário, título da tarefa, número do processo...). */
const TAG = 'teste-alvo';
const NUM = '99860000000000000003';
let caseId = '';
let taskId = '';

async function limpa() {
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { cases } = await import('@/db/schema/case');
  const { task } = await import('@/db/schema/task');
  const [c] = await db.select({ id: cases.id }).from(cases).where(eq(cases.number, NUM));
  if (c) await db.delete(task).where(eq(task.caseId, c.id));
  await db.delete(cases).where(eq(cases.number, NUM));
  await db.delete(user).where(like(user.id, `${TAG}-%`));
}
beforeAll(async () => {
  await limpa();
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { cases } = await import('@/db/schema/case');
  const { task } = await import('@/db/schema/task');
  await db.insert(user).values({ id: `${TAG}-u`, name: 'Pessoa Alvo', email: `${TAG}-u@teste.local`, emailVerified: true, role: 'lawyer' });
  [{ id: caseId }] = await db.insert(cases).values({ number: NUM, portfolio: 'civil' }).returning({ id: cases.id });
  [{ id: taskId }] = await db.insert(task).values({ title: 'Contestação do alvo', caseId }).returning({ id: task.id });
});
afterAll(async () => { await limpa(); const { pool } = await import('@/db'); await pool.end(); });

describe('resolveAuditTargets', () => {
  it('nomeia usuário (com e-mail), processo e tarefa; registro apagado usa o nome que o diff guardou', async () => {
    const { resolveAuditTargets } = await import('@/server/audit-targets');
    const gone = '11111111-2222-3333-4444-555555555555';
    const t = await resolveAuditTargets([
      { entity: 'user', entityId: `${TAG}-u`, diff: null },
      { entity: 'case', entityId: caseId, diff: null },
      { entity: 'task', entityId: taskId, diff: null },
      { entity: 'holiday', entityId: gone, diff: { before: { description: 'Dia do Teste' } } },
      { entity: 'movement', entityId: gone, diff: null },
      { entity: 'user', entityId: 'idOpacoDeUsuarioQueNaoExisteMais01', diff: null },
      { entity: 'user', entityId: 'alguem@empresa.com.br', diff: null },
    ]);
    expect(t.get(`user:${TAG}-u`)).toBe(`Pessoa Alvo (${TAG}-u@teste.local)`);
    expect(t.get(`case:${caseId}`)).toBe('9986000-00.0000.0.00.0003');
    expect(t.get(`task:${taskId}`)).toContain('Contestação do alvo');
    expect(t.get(`task:${taskId}`)).toContain('processo');
    expect(t.get(`holiday:${gone}`)).toBe('Dia do Teste (registro removido)');
    expect(t.get(`movement:${gone}`)).toBe('(registro removido)');
    expect(t.get('user:idOpacoDeUsuarioQueNaoExisteMais01')).toBe('(usuário removido)');
    expect(t.get('user:alguem@empresa.com.br')).toBe('alguem@empresa.com.br');
  });
});
