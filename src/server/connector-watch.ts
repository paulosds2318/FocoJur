import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '@/db';
import { user } from '@/db/schema';
import { appSetting, connectorRun } from '@/db/schema/inbox';
import { sendMail, escapeHtml } from '@/lib/mail';
import { getDjenIntervalHours } from '@/server/settings';

/** Um mesmo aviso (por conector e tipo) não se repete antes disto: sem isso, cada rodada com falha mandaria outro e-mail. */
export const ALERT_EVERY_MS = 24 * 60 * 60 * 1000;
export const MAX_FAILURES = 3;

/** Falha repetida: as últimas `max` execuções (mais recente primeiro) foram todas com erro ou parciais (parcial = o CNJ recusou parte das consultas). */
export function repeatedProblem(statuses: string[], max = MAX_FAILURES): boolean {
  return statuses.length >= max && statuses.slice(0, max).every((s) => s === 'error' || s === 'partial');
}

/** Depois de quantas horas sem NENHUMA execução o conector é considerado parado: duas rodadas perdidas + 1 h de folga (mínimo 3 h). */
export function staleAfterHours(intervalHours: number): number {
  return Math.max(3, intervalHours * 2 + 1);
}

export function isStale(lastRunAt: Date | null, now: Date, intervalHours: number): boolean {
  if (!lastRunAt) return false; // nunca rodou (ainda não configurado): não há o que cobrar
  return now.getTime() - lastRunAt.getTime() > staleAfterHours(intervalHours) * 3_600_000;
}

/** Já mandou este aviso nas últimas 24 h? */
async function recentlySent(key: string, now: Date): Promise<boolean> {
  const [row] = await db.select().from(appSetting).where(eq(appSetting.key, key));
  const at = row ? Date.parse(row.value) : NaN;
  return Number.isFinite(at) && now.getTime() - at < ALERT_EVERY_MS;
}

async function markSent(key: string, now: Date) {
  await db.insert(appSetting).values({ key, value: now.toISOString() })
    .onConflictDoUpdate({ target: appSetting.key, set: { value: now.toISOString(), updatedAt: now } });
}

/**
 * Avisa os admins por e-mail, no máximo uma vez a cada 24 h por (conector, tipo). O envio nunca derruba quem chamou:
 * se o e-mail não estiver configurado, só registra no log e tenta de novo na próxima verificação (o aviso não é marcado como enviado).
 */
export async function alertAdmins(name: string, kind: 'falhas' | 'parado', subject: string, html: string, now = new Date()): Promise<'enviado' | 'ja-avisado' | 'sem-admin' | 'falhou'> {
  const key = `alert_sent:${name}:${kind}`;
  if (await recentlySent(key, now)) return 'ja-avisado';
  const admins = await db.select({ email: user.email }).from(user).where(eq(user.role, 'admin'));
  if (!admins.length) return 'sem-admin';
  try {
    await sendMail(admins.map((a) => a.email), subject, html);
  } catch (e) {
    console.error(`[conector ${name}] não consegui enviar o aviso (${kind}):`, e instanceof Error ? e.message : e);
    return 'falhou';
  }
  await markSent(key, now);
  return 'enviado';
}

/** Chamado pelo runner depois de uma execução com erro ou parcial. */
export async function alertIfRepeatedFailures(name: string, lastError: string) {
  const recent = await db.select({ status: connectorRun.status }).from(connectorRun)
    .where(and(eq(connectorRun.connector, name), ne(connectorRun.status, 'running')))
    .orderBy(desc(connectorRun.startedAt)).limit(MAX_FAILURES);
  if (!repeatedProblem(recent.map((r) => r.status))) return;
  await alertAdmins(name, 'falhas', `FocoJur: o conector ${name} falhou ${MAX_FAILURES} vezes seguidas`,
    `<p>As últimas ${MAX_FAILURES} execuções terminaram com erro ou de forma parcial (parte das consultas foi recusada).</p><p>Último problema: ${escapeHtml(lastError.slice(0, 300))}</p><p>Veja a tela Conectores.</p>`);
}

/**
 * Vigia o DJEN: se ele deveria ter rodado e não há NENHUMA execução recente, o agendador parou (cron-job.org, GitHub ou a Vercel).
 * Nesse caso nenhuma falha é registrada, então só esta checagem percebe. Roda a cada 15 min junto da verificação do orçamento de IA,
 * que é chamada direto pelo cron-job.org, sem passar pelo GitHub (assim a vigia não cai junto com o que ela vigia).
 */
export async function checkConnectorHealth(now = new Date()): Promise<string> {
  if ((process.env.DJEN_ENABLED ?? 'true') === 'false') return 'DJEN pausado (DJEN_ENABLED=false)';
  const [last] = await db.select({ startedAt: connectorRun.startedAt }).from(connectorRun)
    .where(and(eq(connectorRun.connector, 'djen'), ne(connectorRun.status, 'not_configured')))
    .orderBy(desc(connectorRun.startedAt)).limit(1);
  const hours = await getDjenIntervalHours();
  if (!isStale(last?.startedAt ?? null, now, hours)) return 'DJEN em dia';
  const desde = last!.startedAt.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const r = await alertAdmins('djen', 'parado', 'FocoJur: o DJEN está sem rodar',
    `<p>A última consulta ao DJEN foi em <strong>${desde}</strong> e o intervalo configurado é de ${hours} h: o agendamento parece ter parado.</p><p>Confira o agendador (cron-job.org e o fluxo do GitHub) e a tela Conectores.</p>`, now);
  return `DJEN sem rodar desde ${desde} (${r})`;
}
