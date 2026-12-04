import { headers } from 'next/headers';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { db } from '@/db';
import { account, session, user, userPreference } from '@/db/schema';
import { auth } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { validateNewPassword } from '@/lib/auth/password';

type Result = { ok: true } | { ok: false; error: string };

async function current() {
  return auth.api.getSession({ headers: await headers() });
}

/** Nome que aparece nas tarefas, na Auditoria e nos menus. O e-mail só o administrador altera. */
export async function updateOwnName(name: string): Promise<Result> {
  const s = await current();
  if (!s) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  const next = name.replace(/\s+/g, ' ').trim();
  if (next.length < 2 || next.length > 80) return { ok: false, error: 'Informe um nome de 2 a 80 caracteres.' };
  if (next === s.user.name) return { ok: true };
  await db.update(user).set({ name: next }).where(eq(user.id, s.user.id));
  await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'update', diff: { name: { before: s.user.name, after: next }, via: 'minha_conta' } });
  return { ok: true };
}

/** Troca a própria senha (exige a atual) e encerra as outras sessões abertas. */
export async function changeOwnPassword(currentPassword: string, next: string, confirm: string): Promise<Result> {
  const s = await current();
  if (!s) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  const [cred] = await db.select().from(account).where(and(eq(account.userId, s.user.id), eq(account.providerId, 'credential'))).limit(1);
  if (!cred?.password) return { ok: false, error: 'Conta sem senha cadastrada.' };
  const ctx = await auth.$context;
  if (!(await ctx.password.verify({ hash: cred.password, password: currentPassword }))) {
    await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'permission_denied', diff: { via: 'minha_conta', motivo: 'senha atual incorreta' } });
    return { ok: false, error: 'A senha atual não confere.' };
  }
  const err = validateNewPassword(next, confirm, currentPassword);
  if (err) return { ok: false, error: err.replace('da temporária', 'da atual') };
  await db.update(account).set({ password: await ctx.password.hash(next) }).where(eq(account.id, cred.id));
  await db.delete(session).where(and(eq(session.userId, s.user.id), ne(session.id, s.session.id)));
  await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'password_change' });
  return { ok: true };
}

export type MySession = { id: string; device: string; ip: string | null; since: Date; isCurrent: boolean };

/** "Chrome · Windows" a partir do user-agent (sem guardar mais do que isso). */
function device(ua: string | null) {
  if (!ua) return 'Dispositivo desconhecido';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Sistema desconhecido';
  return `${browser} · ${os}`;
}

export async function listMySessions(userId: string, currentSessionId: string): Promise<MySession[]> {
  const rows = await db.select().from(session).where(and(eq(session.userId, userId), gt(session.expiresAt, new Date()))).orderBy(desc(session.createdAt));
  return rows.map((r) => ({ id: r.id, device: device(r.userAgent), ip: r.ipAddress, since: r.createdAt, isCurrent: r.id === currentSessionId }));
}

/** Encerra uma sessão (ou todas as outras, se `id` vier vazio). A sessão atual nunca é encerrada aqui: para isso existe o Sair. */
export async function endMySessions(id?: string): Promise<Result> {
  const s = await current();
  if (!s) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  if (id === s.session.id) return { ok: false, error: 'Esta é a sessão em uso. Use "Sair" para encerrá-la.' };
  const where = id ? and(eq(session.userId, s.user.id), eq(session.id, id)) : and(eq(session.userId, s.user.id), ne(session.id, s.session.id));
  await db.delete(session).where(where);
  await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'update', diff: { via: 'minha_conta', sessoesEncerradas: id ? 'uma' : 'todas as outras' } });
  return { ok: true };
}

/** Dados de acesso (somente leitura): perfil, conta mestre, criação da conta e último acesso. */
export async function accessInfo(userId: string) {
  const [u] = await db.select({ createdAt: user.createdAt, isMaster: user.isMaster, active: user.active }).from(user).where(eq(user.id, userId));
  const [last] = await db.select({ at: session.createdAt }).from(session).where(eq(session.userId, userId)).orderBy(desc(session.createdAt)).limit(1);
  return { createdAt: u?.createdAt ?? null, isMaster: u?.isMaster ?? false, active: u?.active ?? true, lastLogin: last?.at ?? null };
}

/** Resumo diário de prazos por e-mail (7h, dias úteis): ligado por padrão. */
export async function getDailyDigest(userId: string) {
  const [p] = await db.select({ v: userPreference.dailyDigest }).from(userPreference).where(eq(userPreference.userId, userId));
  return p?.v ?? true;
}

export async function setDailyDigest(enabled: boolean): Promise<Result> {
  const s = await current();
  if (!s) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  const before = await getDailyDigest(s.user.id);
  await db.insert(userPreference).values({ userId: s.user.id, dailyDigest: enabled }).onConflictDoUpdate({ target: userPreference.userId, set: { dailyDigest: enabled, updatedAt: new Date() } });
  if (before !== enabled) await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'update', diff: { dailyDigest: { before, after: enabled }, via: 'minha_conta' } });
  return { ok: true };
}

/** Tour guiado de boas-vindas: aparece sozinho até a pessoa concluir ou pular uma vez. */
export async function getOnboardingDone(userId: string) {
  const [p] = await db.select({ v: userPreference.onboardingDoneAt }).from(userPreference).where(eq(userPreference.userId, userId));
  return !!p?.v;
}

export async function finishOnboarding(): Promise<Result> {
  const s = await current();
  if (!s) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  const now = new Date();
  await db.insert(userPreference).values({ userId: s.user.id, onboardingDoneAt: now }).onConflictDoUpdate({ target: userPreference.userId, set: { onboardingDoneAt: now, updatedAt: now } });
  return { ok: true };
}
