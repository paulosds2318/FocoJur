import 'dotenv/config';
import { and, eq, inArray, like, or } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** 30/11/2026: admin comum não mexe em outro admin; a master mexe em todos; ninguém mexe na master; tudo vai para a Auditoria. */
const TAG = 'teste-perm';
const ids = { master: `${TAG}-master`, a: `${TAG}-a`, b: `${TAG}-b`, l: `${TAG}-l` };
const all = Object.values(ids);

async function limpa() {
  const { db } = await import('@/db');
  const { auditLog, user } = await import('@/db/schema');
  await db.delete(auditLog).where(or(inArray(auditLog.actorId, all), inArray(auditLog.entityId, all)));
  await db.delete(user).where(like(user.id, `${TAG}-%`));
}

beforeAll(async () => {
  await limpa();
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const row = (id: string, role: string, isMaster = false) => ({ id, name: `Teste ${id}`, email: `${id}@teste.local`, emailVerified: true, role, isMaster });
  await db.insert(user).values([row(ids.master, 'admin', true), row(ids.a, 'admin'), row(ids.b, 'admin'), row(ids.l, 'lawyer')]);
});
afterAll(async () => { await limpa(); const { pool } = await import('@/db'); await pool.end(); });

async function negativas(actor: string, op: string) {
  const { db } = await import('@/db');
  const { auditLog } = await import('@/db/schema');
  return db.select().from(auditLog).where(and(eq(auditLog.actorId, actor), eq(auditLog.action, 'permission_denied')))
    .then((r) => r.filter((x) => (x.diff as { op?: string } | null)?.op === op));
}

describe('gestão de usuários: quem altera quem', () => {
  it('admin comum não edita outro admin nem a master, e a tentativa fica na Auditoria', async () => {
    const { updateUser } = await import('@/server/users');
    const input = { name: 'Novo Nome', email: `${TAG}-x@teste.local`, role: 'admin' as const };
    expect(await updateUser(ids.a, ids.b, input)).toMatchObject({ ok: false });
    expect(await updateUser(ids.a, ids.master, input)).toMatchObject({ ok: false });
    expect((await negativas(ids.a, 'edit_user')).length).toBe(2);
  });

  it('ninguém edita a master, nem ela mesma', async () => {
    const { updateUser } = await import('@/server/users');
    expect(await updateUser(ids.master, ids.master, { name: 'Outro', email: `${TAG}-m2@teste.local`, role: 'admin' })).toMatchObject({ ok: false });
  });

  it('a master edita outro admin, e a alteração vai para a Auditoria com antes e depois', async () => {
    const { updateUser } = await import('@/server/users');
    const { db } = await import('@/db');
    const { auditLog, user } = await import('@/db/schema');
    expect(await updateUser(ids.master, ids.b, { name: 'Admin B Editado', email: `${ids.b}@teste.local`, role: 'admin' })).toMatchObject({ ok: true });
    expect((await db.select().from(user).where(eq(user.id, ids.b)))[0].name).toBe('Admin B Editado');
    const log = await db.select().from(auditLog).where(and(eq(auditLog.entityId, ids.b), eq(auditLog.action, 'update'), eq(auditLog.actorId, ids.master)));
    expect(log).toHaveLength(1);
    expect((log[0].diff as { name: { before: string; after: string } }).name).toEqual({ before: `Teste ${ids.b}`, after: 'Admin B Editado' });
  });

  it('admin comum edita advogado(a), mas não promove a admin', async () => {
    const { updateUser } = await import('@/server/users');
    expect(await updateUser(ids.a, ids.l, { name: 'Advogada', email: `${ids.l}@teste.local`, role: 'viewer' })).toMatchObject({ ok: true });
    expect(await updateUser(ids.a, ids.l, { name: 'Advogada', email: `${ids.l}@teste.local`, role: 'admin' })).toMatchObject({ ok: false });
    expect((await negativas(ids.a, 'change_role')).length).toBe(1);
  });

  it('desativar: admin comum não desativa outro admin; desativa advogado(a); tudo auditado', async () => {
    const { setUserActive } = await import('@/server/users');
    expect(await setUserActive(ids.a, ids.b, false)).toMatchObject({ ok: false });
    expect(await setUserActive(ids.a, ids.master, false)).toMatchObject({ ok: false });
    expect(await setUserActive(ids.a, ids.l, false)).toMatchObject({ ok: true });
    expect((await negativas(ids.a, 'deactivate')).length).toBe(2);
  });

  it('só a master cria admin; nova senha temporária negada para outro admin', async () => {
    const { createUser, resetTempPassword } = await import('@/server/users');
    expect(await createUser(ids.a, { name: 'Novo Admin', email: `${TAG}-n@teste.local`, role: 'admin' })).toMatchObject({ ok: false });
    expect((await negativas(ids.a, 'create_user')).length).toBe(1);
    expect(await resetTempPassword(ids.a, ids.b)).toMatchObject({ ok: false });
    expect((await negativas(ids.a, 'reset_password')).length).toBe(1);
  });
});
