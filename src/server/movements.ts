import { and, desc, eq, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { cases } from '@/db/schema/case';
import { inboxItem } from '@/db/schema/inbox';
import { deadlineSuggestion, movement } from '@/db/schema/movement';
import { task } from '@/db/schema/task';
import { lookup } from '@/db/schema/lookups';
import { audit } from '@/lib/audit';
import { formatCaseNumber, normalizeCaseNumber } from '@/lib/case-number';
import { layJudgeFrom } from '@/lib/lay-judge';
import { sameUpdateText } from '@/lib/same-update';
import { slug } from '@/db/seed/lookups-data';
import { addBusinessDays, addCalendarDays, addDays, todayInSaoPaulo } from '@/lib/deadlines';
import { markAccepted, runAiTask } from '@/lib/ai';
import { canonicalOption, optionLines } from '@/lib/ai/options';
import { getLookups } from './lookups';
import { checkInternalDue, createTask, getHolidaySet, internalDateFor, statesWithLocalCalendar, type HolidayCtx } from './tasks';

export type MovementSource = 'djen' | 'domicilio' | 'datajud' | 'portal' | 'projuris';

export const DISCARD_REASONS = ['Não é da Foco (homônimo)', 'Já tratado', 'Sem providência', 'Duplicado'] as const;

/** A mesma atualização chegou por outra fonte: não cria alerta novo, só registra que a outra fonte também a trouxe. */
async function noteAlsoSeen(id: string, original: string, source: string) {
  if (original === source) return;
  await db.update(movement).set({ alsoSeen: sql`case when ${source} = any(${movement.alsoSeen}) then ${movement.alsoSeen} else array_append(${movement.alsoSeen}, ${source}) end` }).where(eq(movement.id, id));
}

/** Grava a movimentação sem duplicar (source + external_id) e liga ao processo quando o número já existe. */
export async function ingestMovement(i: {
  source: MovementSource; externalId: string; caseNumber?: string | null; occurredAt: Date; title?: string | null;
  rawText: string; matchedTermId?: string | null;
  /** publicação que a advogada já viu (ex.: a que trouxe o processo a Distribuições): entra como lida, sem gerar alerta */
  alreadyRead?: { by: string | null };
}) {
  // a mesma publicação pode bater em mais de um termo monitorado na mesma busca (ex.: nome da Foco e nome do advogado);
  // a segunda vez que aparece não é uma nova movimentação, mas já está "tratada" se a primeira já tinha achado o processo
  // — senão a Triagem ganhava um item sobrando sem necessidade (RF-104/27-11-2026)
  const [dup] = await db.select({ id: movement.id, caseId: movement.caseId }).from(movement).where(and(eq(movement.source, i.source), eq(movement.externalId, i.externalId))).limit(1);
  if (dup) return { id: dup.id, created: false, linked: !!dup.caseId };
  let caseId: string | null = null;
  let flag: { kind: 'discarded_number' | 'closed_case'; note: string } | null = null;
  if (i.caseNumber) {
    const n = normalizeCaseNumber(i.caseNumber);
    const [c] = await db.select({ id: cases.id, monitoring: cases.monitoring, closedAt: cases.closedAt }).from(cases).where(and(eq(cases.number, n), isNull(cases.deletedAt))).limit(1);
    // monitoramento desligado à mão: não gera alerta. Conta como "tratado" (linked) para não virar processo novo em Distribuições.
    // Processo ENCERRADO é diferente: uma atualização que chega depois do encerramento é alerta, avisando que ele estava encerrado.
    if (c && !c.monitoring && !c.closedAt) return { id: '', created: false, linked: true, skipped: 'monitoring_off' as const };
    caseId = c?.id ?? null;
    if (c?.closedAt) flag = { kind: 'closed_case', note: `Processo encerrado em ${c.closedAt.split('-').reverse().join('/')}. Chegou uma atualização depois do encerramento.` };
    else if (!c) {
      // número que foi ignorado em Distribuições: a atualização NÃO volta como "Novo"; vira alerta marcado como processo ignorado antes
      const ign = await ignoredBefore(n);
      if (ign) flag = { kind: 'discarded_number', note: `Este número foi ignorado em Distribuições em ${new Date(ign).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Chegou uma atualização: decida se ele passa a ser acompanhado.` };
    }
  }
  // o DJEN publica a mesma intimação uma vez por destinatário (ids diferentes, mesmo texto e data): se o processo já tem essa
  // atualização, não vira um segundo alerta (pedido de 27/11/2026)
  if (caseId) {
    const [same] = await db.select({ id: movement.id, source: movement.source }).from(movement)
      .where(and(eq(movement.caseId, caseId), eq(movement.rawText, i.rawText), sql`(${movement.occurredAt} at time zone 'America/Sao_Paulo')::date = (${i.occurredAt.toISOString()}::timestamptz at time zone 'America/Sao_Paulo')::date`)).limit(1);
    if (same) { await noteAlsoSeen(same.id, same.source, i.source); return { id: same.id, created: false, linked: true }; }
    // a mesma publicação vinda de outra fonte (DJEN x Projuris) tem cabeçalho diferente: compara o corpo do ato, com folga de 3 dias (o portal, o DJEN e o Projuris datam o mesmo ato de formas diferentes)
    const day = i.occurredAt.toISOString().slice(0, 10);
    const near = await db.select({ id: movement.id, rawText: movement.rawText, source: movement.source }).from(movement).where(and(
      eq(movement.caseId, caseId),
      sql`(${movement.occurredAt} at time zone 'America/Sao_Paulo')::date between (${day}::date - 3) and (${day}::date + 3)`,
    ));
    const twin = near.find((m) => m.rawText && sameUpdateText(m.rawText, i.rawText));
    if (twin) { await noteAlsoSeen(twin.id, twin.source, i.source); return { id: twin.id, created: false, linked: true }; }
  }
  const [row] = await db
    .insert(movement)
    .values({
      caseId, source: i.source, externalId: i.externalId, occurredAt: i.occurredAt, rawText: i.rawText, matchedTermId: i.matchedTermId ?? null,
      title: flag?.kind === 'discarded_number' && i.caseNumber ? `${formatCaseNumber(normalizeCaseNumber(i.caseNumber))}${i.title ? ` · ${i.title}` : ''}` : (i.title ?? null),
      ...(flag ? { flag: flag.kind, flagNote: flag.note } : {}),
      ...(i.alreadyRead ? { triageStatus: 'linked' as const, readBy: i.alreadyRead.by, readAt: new Date() } : {}),
    })
    .returning({ id: movement.id });
  if (caseId) await fillLayJudge(caseId, i.rawText);
  if (caseId) await db.update(cases).set({ lastMovementAt: sql`greatest(coalesce(${cases.lastMovementAt}, 'epoch'), ${i.occurredAt.toISOString()}::timestamptz)` }).where(eq(cases.id, caseId));
  return { id: row.id, created: true, linked: !!caseId || flag?.kind === 'discarded_number' };
}

/** Juiz leigo preenchido sozinho pelo texto da publicação, só quando o processo ainda não tem um (nunca troca o que a equipe escolheu). */
async function fillLayJudge(caseId: string, text: string) {
  const name = layJudgeFrom(text);
  if (!name) return;
  const [c] = await db.select({ layJudgeId: cases.layJudgeId }).from(cases).where(eq(cases.id, caseId));
  if (!c || c.layJudgeId) return;
  const code = slug(name);
  let [item] = await db.select({ id: lookup.id }).from(lookup).where(and(eq(lookup.type, 'lay_judge'), eq(lookup.code, code))).limit(1);
  if (!item) [item] = await db.insert(lookup).values({ type: 'lay_judge', code, label: name }).returning({ id: lookup.id });
  await db.update(cases).set({ layJudgeId: item.id }).where(eq(cases.id, caseId));
  await audit({ actorId: null, entity: 'case', entityId: caseId, action: 'update', diff: { layJudgeId: { before: null, after: item.id }, automatico: 'lido do texto da publicação', juiz: name } });
}

/** Quando (se) o número foi ignorado em Distribuições e não está esperando decisão nem virou processo. */
export async function ignoredBefore(number: string): Promise<Date | null> {
  const items = await db.select({ status: inboxItem.status, at: inboxItem.updatedAt }).from(inboxItem).where(eq(inboxItem.caseNumber, number));
  if (!items.length || items.some((x) => x.status !== 'discarded')) return null;
  return items.map((x) => x.at).sort((a, b) => b.getTime() - a.getTime())[0];
}

/** Calcula a data final com o calendário do sistema (regra 2); a data da IA serve só de conferência. */
export async function computeDueDate(startDate: string, days: number, dayCount: 'business' | 'calendar', ctx?: HolidayCtx) {
  const holidays = await getHolidaySet(ctx);
  return dayCount === 'business' ? addBusinessDays(startDate, days, holidays) : addCalendarDays(startDate, days, holidays);
}

/** Texto enviado à IA para o prazo: a publicação + os tipos de ato cadastrados com a descrição (prazo e contagem) de cada um. */
export function buildDeadlinePrompt(text: string, types: { label: string; description?: string | null }[]) {
  if (!types.length) return text;
  return `${text}\n\nTipos de ato cadastrados (escolha um rótulo EXATO para actType, seguindo a descrição):\n${optionLines(types)}`;
}

/**
 * Resumo e sugestão de prazo por IA (nunca cria tarefa sozinho — regra 1).
 * Retorna sem erro se a IA não estiver configurada: a movimentação segue para triagem sem resumo.
 */
export async function enrichMovementWithAI(movementId: string, fetchFn?: typeof fetch, opts: { userId?: string; replace?: boolean } = {}) {
  const [m] = await db.select().from(movement).where(eq(movement.id, movementId));
  if (!m?.rawText) return { ok: false as const, error: 'Movimentação sem texto.' };
  const ctx = { caseId: m.caseId, fetchFn, userId: opts.userId };
  const text = `${m.title ?? ''}\n${m.rawText}`.slice(0, 12_000);
  const sum = await runAiTask('movement_summary', text, ctx);
  if (sum.ok) await db.update(movement).set({ aiSummary: sum.output.summary }).where(eq(movement.id, movementId));
  const types = (await getLookups(['task_type'])).task_type;
  const sug = await runAiTask('deadline_suggestion', buildDeadlinePrompt(text, types), ctx);
  if (!sug.ok || !sug.output.hasDeadline || !sug.output.actType) return { ok: sum.ok, summary: sum.ok, suggestion: false };
  const o = sug.output;
  // pedido manual de novo: troca a sugestão anterior que ninguém decidiu (a já decidida fica no histórico)
  if (opts.replace) await db.delete(deadlineSuggestion).where(and(eq(deadlineSuggestion.movementId, movementId), isNull(deadlineSuggestion.decision)));
  const start = o.startDate && /^\d{4}-\d{2}-\d{2}$/.test(o.startDate) ? o.startDate : m.occurredAt.toISOString().slice(0, 10);
  const [c] = m.caseId ? await db.select({ state: cases.state, city: cases.city, court: cases.court }).from(cases).where(eq(cases.id, m.caseId)) : [];
  const dueDate = o.days && o.dayCount ? await computeDueDate(start, o.days, o.dayCount, c) : o.hearing?.date ?? o.dueDate ?? null;
  await db.insert(deadlineSuggestion).values({
    movementId, actType: canonicalOption(o.actType, types) ?? (o.actType as string), days: o.days ?? null, dayCount: o.dayCount ?? null, dueDate: dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null,
    legalBasis: o.legalBasis ?? null, confidence: o.confidence.toFixed(3), aiCallId: sug.aiCallId,
  });
  return { ok: true as const, summary: sum.ok, suggestion: true };
}

// ---------- triagem ----------
export type TriageFilters = { source?: string; state?: string; portfolio?: string; unlinked?: boolean; withSuggestion?: boolean };

export const TRIAGE_PAGE_SIZE = 20;

export async function listPendingMovements(f: TriageFilters, opts: { page?: number; pageSize?: number } = {}) {
  const size = opts.pageSize ?? TRIAGE_PAGE_SIZE;
  const conds: SQL[] = [eq(movement.triageStatus, 'pending')];
  if (f.source) conds.push(eq(movement.source, f.source as 'djen'));
  if (f.unlinked) conds.push(isNull(movement.caseId));
  if (f.portfolio) conds.push(eq(cases.portfolio, f.portfolio as 'civil'));
  if (f.state) conds.push(eq(cases.state, f.state.toUpperCase()));
  if (f.withSuggestion) conds.push(sql`exists (select 1 from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null)`);
  const filtered = and(...conds);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(movement).leftJoin(cases, eq(cases.id, movement.caseId)).where(filtered);
  const page = Math.min(Math.max(1, opts.page ?? 1), Math.max(1, Math.ceil(total / size)));
  const rows = await db
    .select({
      id: movement.id, source: movement.source, occurredAt: movement.occurredAt, title: movement.title, rawText: movement.rawText,
      aiSummary: movement.aiSummary, caseId: movement.caseId, caseNumber: cases.number, portfolio: cases.portfolio, state: cases.state,
      termId: movement.matchedTermId,
      sugId: sql<string | null>`(select d.id from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugAct: sql<string | null>`(select d.act_type from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugDays: sql<number | null>`(select d.days from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugCount: sql<string | null>`(select d.day_count from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugDue: sql<string | null>`(select d.due_date from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugBasis: sql<string | null>`(select d.legal_basis from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
      sugConf: sql<string | null>`(select d.confidence from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
    })
    .from(movement)
    .leftJoin(cases, eq(cases.id, movement.caseId))
    .where(filtered)
    .orderBy(desc(movement.occurredAt), desc(movement.id))
    .limit(size)
    .offset((page - 1) * size);
  return { rows, total, page, pageSize: size };
}

/** Alerta pendente de um processo cadastrado, para a tela de criar tarefa (nada se o alerta já foi tratado ou não tem processo). */
export async function getPendingMovement(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [m] = await db
    .select({
      id: movement.id, caseId: movement.caseId, caseNumber: cases.number, title: movement.title, rawText: movement.rawText,
      aiSummary: movement.aiSummary, occurredAt: movement.occurredAt,
      sugAct: sql<string | null>`(select d.act_type from deadline_suggestion d where d.movement_id = ${movement.id} and d.decision is null order by d.created_at desc limit 1)`,
    })
    .from(movement)
    .innerJoin(cases, eq(cases.id, movement.caseId))
    .where(and(eq(movement.id, id), eq(movement.triageStatus, 'pending')));
  return m ?? null;
}

export type PendingMovement = Awaited<ReturnType<typeof listPendingMovements>>['rows'][number];

/** Linha do tempo de um processo: todos os andamentos (pendentes, lidos, com tarefa, descartados), do mais recente ao mais antigo. */
export async function listCaseMovements(caseId: string) {
  return db
    .select({
      id: movement.id, source: movement.source, occurredAt: movement.occurredAt, title: movement.title, rawText: movement.rawText,
      aiSummary: movement.aiSummary, status: movement.triageStatus, discardReason: movement.discardReason, readAt: movement.readAt,
      readerName: sql<string | null>`(select name from "user" where id = ${movement.readBy})`,
      taskId: sql<string | null>`(select t.id from task t where (t.movement_id = "movement"."id" or t.id = "movement"."updated_task_id") order by t.created_at desc limit 1)`,
      taskTitle: sql<string | null>`(select t.title from task t where (t.movement_id = "movement"."id" or t.id = "movement"."updated_task_id") order by t.created_at desc limit 1)`,
      taskDue: sql<string | null>`(select t.due_date from task t where (t.movement_id = "movement"."id" or t.id = "movement"."updated_task_id") order by t.created_at desc limit 1)`,
    })
    .from(movement)
    .where(eq(movement.caseId, caseId))
    .orderBy(desc(movement.occurredAt), desc(movement.id));
}

/** RF-102: vincular a um processo existente (busca pelo número). */
export async function linkMovement(actorId: string, movementId: string, caseNumber: string) {
  const n = normalizeCaseNumber(caseNumber);
  const [c] = await db.select({ id: cases.id }).from(cases).where(and(eq(cases.number, n), isNull(cases.deletedAt))).limit(1);
  if (!c) return { ok: false as const, error: 'Processo não encontrado. Cadastre-o por Distribuições.' };
  // vincular NÃO tira da fila: o andamento segue pendente para a advogada criar a tarefa, marcar como lido ou descartar
  await db.update(movement).set({ caseId: c.id }).where(and(eq(movement.id, movementId), eq(movement.triageStatus, 'pending')));
  await audit({ actorId, entity: 'movement', entityId: movementId, action: 'update', diff: { after: { caseId: c.id } } });
  return { ok: true as const };
}

/**
 * Um alerta por processo: as atualizações novas do mesmo processo ficam agrupadas no alerta pendente dele. Decidir o alerta
 * (criar/atualizar tarefa, ignorar, marcar lido) vale para todas as atualizações pendentes daquele processo; as outras ficam
 * registradas como "tratadas junto" com o alerta escolhido.
 */
async function settleSiblings(
  actorId: string, m: { id: string; caseId: string | null }, status: 'task_created' | 'discarded' | 'linked',
  extra: { updatedTaskId?: string; discardReason?: string } = {},
) {
  if (!m.caseId) return 0;
  const sibs = await db.update(movement)
    .set({ triageStatus: status, readBy: actorId, readAt: new Date(), groupedWith: m.id, ...extra })
    .where(and(eq(movement.caseId, m.caseId), eq(movement.triageStatus, 'pending'), ne(movement.id, m.id)))
    .returning({ id: movement.id });
  for (const s of sibs) await audit({ actorId, entity: 'movement', entityId: s.id, action: 'update', diff: { ...(extra.discardReason ? { reason: extra.discardReason } : {}), after: { triage: status, groupedWith: m.id } } });
  return sibs.length;
}

export async function discardMovements(actorId: string, ids: string[], reason: string) {
  if (!DISCARD_REASONS.includes(reason as never)) return { ok: false as const, error: 'Escolha o motivo do descarte.' };
  if (!ids.length) return { ok: false as const, error: 'Nada selecionado.' };
  const alvo = await db.select({ id: movement.id, caseId: movement.caseId }).from(movement).where(and(inArray(movement.id, ids), eq(movement.triageStatus, 'pending')));
  await db.update(movement).set({ triageStatus: 'discarded', discardReason: reason, readBy: actorId, readAt: new Date() }).where(and(inArray(movement.id, ids), eq(movement.triageStatus, 'pending')));
  for (const m of alvo) await settleSiblings(actorId, m, 'discarded', { discardReason: reason });
  // um registro por alerta, para o histórico de cada um
  for (const id of ids) await audit({ actorId, entity: 'movement', entityId: id, action: 'update', diff: { reason, after: { triage: 'discarded' } } });
  return { ok: true as const, n: ids.length };
}

export async function markMovementsRead(actorId: string, ids: string[]) {
  if (!ids.length) return;
  const alvo = await db.select({ id: movement.id, caseId: movement.caseId }).from(movement).where(and(inArray(movement.id, ids), eq(movement.triageStatus, 'pending')));
  await db.update(movement).set({ triageStatus: 'linked', readBy: actorId, readAt: new Date() }).where(and(inArray(movement.id, ids), eq(movement.triageStatus, 'pending')));
  for (const m of alvo) await settleSiblings(actorId, m, 'linked');
  await audit({ actorId, entity: 'movement', action: 'update', diff: { read: ids } });
}

/**
 * RF-04: Confirmar prazo cria a tarefa e grava `accepted`; Ajustar grava `edited`. Nada vira tarefa sem este clique.
 */
export async function decideSuggestion(actorId: string, suggestionId: string, decision: 'accepted' | 'edited' | 'rejected', finalDue?: string | null) {
  const [s] = await db.select().from(deadlineSuggestion).where(eq(deadlineSuggestion.id, suggestionId));
  if (!s || s.decision) return { ok: false as const, error: 'Sugestão já decidida.' };
  const [m] = await db.select().from(movement).where(eq(movement.id, s.movementId));
  const due = decision === 'edited' ? finalDue : s.dueDate;
  if (decision !== 'rejected' && (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due))) return { ok: false as const, error: 'Informe uma data de prazo válida.' };

  let taskId: string | null = null;
  if (decision !== 'rejected') {
    const [t] = await db.select({ id: lookup.id }).from(lookup).where(and(eq(lookup.type, 'task_type'), sql`lower(${lookup.label}) = lower(${s.actType})`)).limit(1);
    const [created] = await db.insert(task).values({
      title: s.actType, caseId: m?.caseId ?? null, movementId: s.movementId, typeId: t?.id ?? null, dueDate: due!, origin: 'ai_suggestion', status: 'todo',
      internalDueDate: await internalDateFor(t?.id ?? null, due!), // prazo interno automático do tipo, quando houver a regra
    }).returning({ id: task.id });
    taskId = created.id;
    await db.update(movement).set({ triageStatus: 'task_created', readBy: actorId, readAt: new Date() }).where(eq(movement.id, s.movementId));
  }
  await db.update(deadlineSuggestion).set({ decision, decidedBy: actorId, decidedAt: new Date(), finalDueDate: decision === 'rejected' ? null : due }).where(eq(deadlineSuggestion.id, suggestionId));
  if (s.aiCallId) await markAccepted(s.aiCallId, decision === 'accepted');
  await audit({ actorId, entity: 'deadline_suggestion', entityId: suggestionId, action: decision === 'accepted' ? 'ai_accept' : decision === 'edited' ? 'ai_edit' : 'ai_reject', diff: { suggested: s.dueDate, final: due ?? null, taskId } });
  return { ok: true as const, taskId };
}

/**
 * Criação MANUAL de tarefa a partir de um andamento (não depende da IA). O prazo vem de uma data escolhida OU de "N dias úteis/corridos"
 * contados da data da publicação, sempre calculados pelo sistema com o calendário de feriados (regra 2).
 */
export async function createTaskFromMovement(actorId: string, movementId: string, raw: Record<string, string>) {
  const [m] = await db.select().from(movement).where(eq(movement.id, movementId));
  if (!m) return { ok: false as const, error: 'Andamento não encontrado.' };
  if (!m.caseId) return { ok: false as const, error: 'Vincule o andamento a um processo antes de criar a tarefa.' };
  const title = (raw.title ?? '').trim();
  if (title.length < 3) return { ok: false as const, error: 'Informe o título da tarefa.' };
  let due = (raw.dueDate ?? '').trim();
  if (raw.days?.trim()) {
    const days = Number(raw.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) return { ok: false as const, error: 'Dias do prazo: informe um número entre 1 e 365.' };
    const [c] = await db.select({ state: cases.state, city: cases.city, court: cases.court }).from(cases).where(eq(cases.id, m.caseId));
    due = await computeDueDate(m.occurredAt.toISOString().slice(0, 10), days, raw.dayCount === 'calendar' ? 'calendar' : 'business', c);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok: false as const, error: 'Informe a data do prazo ou o número de dias.' };
  const res = await createTask(actorId, { title, caseId: m.caseId, typeId: raw.typeId ?? '', dueDate: due, internalDueDate: raw.internalDueDate ?? '', dueTime: '', ownerId: raw.ownerId ?? '', reviewerId: '' });
  if (!res.ok) return res;
  await db.update(task).set({ movementId }).where(eq(task.id, res.id));
  await db.update(movement).set({ triageStatus: 'task_created', readBy: actorId, readAt: new Date() }).where(eq(movement.id, movementId));
  await audit({ actorId, entity: 'movement', entityId: movementId, action: 'update', diff: { after: { triage: 'task_created', taskId: res.id, dueDate: due } } });
  await settleSiblings(actorId, m, 'task_created', { updatedTaskId: res.id });
  return { ok: true as const, taskId: res.id, dueDate: due };
}

/** Tarefas abertas do processo do alerta, para a advogada escolher entre criar outra ou atualizar uma que já existe. */
export async function openTasksForAlert(caseId: string) {
  return db.select({ id: task.id, title: task.title, dueDate: task.dueDate, internalDueDate: task.internalDueDate })
    .from(task).where(and(eq(task.caseId, caseId), sql`${task.status} not in ('done','cancelled')`)).orderBy(task.dueDate);
}

/**
 * Atualiza uma tarefa que já existe no processo com a nova publicação: muda só o que vier preenchido (prazo limite, interno ou
 * "N dias" contados da publicação, com o calendário do sistema) e marca o alerta como tratado, ligado a essa tarefa.
 */
export async function applyMovementToTask(actorId: string, movementId: string, taskId: string, raw: Record<string, string>) {
  const [m] = await db.select().from(movement).where(and(eq(movement.id, movementId), eq(movement.triageStatus, 'pending')));
  if (!m) return { ok: false as const, error: 'Este alerta já foi tratado.' };
  if (!m.caseId) return { ok: false as const, error: 'Vincule o alerta a um processo antes de atualizar uma tarefa.' };
  const [t] = await db.select().from(task).where(and(eq(task.id, taskId), eq(task.caseId, m.caseId)));
  if (!t || t.status === 'done' || t.status === 'cancelled') return { ok: false as const, error: 'Escolha uma tarefa aberta deste processo.' };

  let due = (raw.dueDate ?? '').trim() || null;
  if (raw.days?.trim()) {
    const days = Number(raw.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) return { ok: false as const, error: 'Dias do prazo: informe um número entre 1 e 365.' };
    const [c] = await db.select({ state: cases.state, city: cases.city, court: cases.court }).from(cases).where(eq(cases.id, m.caseId));
    due = await computeDueDate(m.occurredAt.toISOString().slice(0, 10), days, raw.dayCount === 'calendar' ? 'calendar' : 'business', c);
  }
  const internal = (raw.internalDueDate ?? '').trim() || null;
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok: false as const, error: 'Prazo limite inválido.' };
  const newDue = due ?? t.dueDate;
  const newInternal = internal ?? (due && t.internalDueDate && t.internalDueDate > due ? due : t.internalDueDate);
  const err = checkInternalDue(newDue, newInternal);
  if (err) return { ok: false as const, error: err };

  const diff: Record<string, { before: unknown; after: unknown }> = {};
  if (newDue !== t.dueDate) diff.dueDate = { before: t.dueDate, after: newDue };
  if (newInternal !== t.internalDueDate) diff.internalDueDate = { before: t.internalDueDate, after: newInternal };
  if (Object.keys(diff).length) {
    await db.update(task).set({ dueDate: newDue, internalDueDate: newInternal }).where(eq(task.id, t.id));
    await audit({ actorId, entity: 'task', entityId: t.id, action: 'update', diff: { ...diff, movementId } });
  }
  await db.update(movement).set({ triageStatus: 'task_created', updatedTaskId: t.id, readBy: actorId, readAt: new Date() }).where(eq(movement.id, movementId));
  await audit({ actorId, entity: 'movement', entityId: movementId, action: 'update', diff: { after: { triage: 'task_created', taskId: t.id, updatedExisting: true } } });
  await settleSiblings(actorId, m, 'task_created', { updatedTaskId: t.id });
  return { ok: true as const, taskId: t.id, changed: Object.keys(diff).length > 0 };
}

/** Aviso "conferir feriados locais": vale para processos de UF sem calendário local cadastrado (ou sem UF). */
export async function localHolidayWarnings() {
  const have = await statesWithLocalCalendar();
  return (state?: string | null) => !state || !have.has(state.toUpperCase());
}

export { addDays, todayInSaoPaulo };

export async function pendingTriageCount() {
  const [r] = await db.execute<{ n: number }>(sql`select count(distinct coalesce(case_id::text, id::text))::int as n from movement where triage_status = 'pending'`).then((x) => x.rows);
  return r?.n ?? 0;
}

/** Máximo de publicações por geração em massa (mesmo limite da Triagem): mantém a rodada dentro dos 300 s e o gasto previsível. */
export const AI_MOVEMENT_BATCH_MAX = 20;

/**
 * Resumo e sugestão de prazo em massa (tela Publicações): só publicações pendentes que ainda não têm resumo (quem já tem
 * fica de fora; para refazer uma, use o botão dela), 4 por vez. Nada vira tarefa: cada sugestão espera a decisão da advogada.
 */
export async function enrichMovementsBatch(actorId: string, ids: string[], fetchFn?: typeof fetch) {
  const all = [...new Set(ids.filter(Boolean))];
  const chosen = all.slice(0, AI_MOVEMENT_BATCH_MAX);
  const stats = { done: 0, withSuggestion: 0, skipped: 0, failed: 0, notSent: all.length - chosen.length };
  let next = 0;
  const worker = async () => {
    while (next < chosen.length) {
      const id = chosen[next++];
      const [m] = await db.select({ aiSummary: movement.aiSummary, triageStatus: movement.triageStatus }).from(movement).where(eq(movement.id, id));
      if (!m || m.triageStatus !== 'pending' || m.aiSummary) { stats.skipped++; continue; }
      const r = await enrichMovementWithAI(id, fetchFn, { userId: actorId, replace: true }).catch(() => null);
      if (r && r.ok && r.summary) { stats.done++; if (r.suggestion) stats.withSuggestion++; } else stats.failed++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, chosen.length) }, worker));
  await audit({ actorId, entity: 'movement', entityId: 'lote', action: 'ai_batch', diff: { requested: all.length, ...stats } });
  return stats;
}
