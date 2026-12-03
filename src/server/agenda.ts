import { eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { inboxItem } from '@/db/schema/inbox';
import { task } from '@/db/schema/task';
import { audit } from '@/lib/audit';
import { isBusinessDay, isValidDay, todayInSaoPaulo } from '@/lib/deadlines';
import { checkInternalDue, getHolidaySet } from './tasks';

export type AgendaKind = 'audiencia' | 'prazo' | 'interno' | 'acompanhamento';
export type AgendaEvent = {
  id: string; // tarefa (audiência, prazo, interno) ou item da Triagem (acompanhamento)
  date: string; // YYYY-MM-DD (Brasília)
  time: string | null; // HH:MM
  kind: AgendaKind;
  title: string;
  caseId: string | null;
  caseNumber: string | null;
  href: string;
  who: string | null;
  whoIds: string[]; // responsáveis (para o filtro "só os meus")
};

/**
 * Agenda: tudo o que está marcado de hoje em diante, sem limite de data (audiências, prazos limite, prazos internos das tarefas abertas
 * e os acompanhamentos de processos novos). Ordenada por dia e hora, para rolar como um calendário.
 */
export async function agendaFrom(today: string, limit = 1500): Promise<AgendaEvent[]> {
  const rows = await db.execute<{ id: string; date: string; time: string | null; kind: AgendaKind; title: string; case_id: string | null; case_number: string | null; href: string; who: string | null; who_ids: string[] | null }>(sql`
    with t as (
      select t.id, t.title, t.case_id, t.due_date, t.internal_due_date, t.due_time, t.hearing_at, c.number as case_number,
        (select string_agg(u.name, ', ' order by ta.created_at) from task_assignee ta join "user" u on u.id = ta.user_id where ta.task_id = t.id) as who,
        (select array_agg(ta.user_id::text) from task_assignee ta where ta.task_id = t.id) as who_ids
      from task t left join "case" c on c.id = t.case_id
      where t.status not in ('done','cancelled')
    )
    select id::text as id, (hearing_at at time zone 'America/Sao_Paulo')::date::text as date, to_char(hearing_at at time zone 'America/Sao_Paulo', 'HH24:MI') as time,
      'audiencia' as kind, title, case_id, case_number, '/tarefas/' || id as href, who, who_ids
      from t where hearing_at is not null and (hearing_at at time zone 'America/Sao_Paulo')::date >= ${today}::date
    union all
    select id::text, due_date::text, to_char(due_time, 'HH24:MI'), 'prazo', title, case_id, case_number, '/tarefas/' || id, who, who_ids
      from t where due_date is not null and due_date >= ${today}::date
    union all
    select id::text, internal_due_date::text, null, 'interno', title, case_id, case_number, '/tarefas/' || id, who, who_ids
      from t where internal_due_date is not null and internal_due_date >= ${today}::date
    union all
    select id::text, follow_up_next::text, null, 'acompanhamento', 'Acompanhar distribuição', null, case_number, '/triagem?item=' || id, null, null::text[]
      from inbox_item where status in ('new','in_review') and follow_up_next is not null and follow_up_next >= ${today}::date
    order by 2, 3 nulls first
    limit ${limit}
  `);
  return rows.rows.map((r) => ({ id: r.id, date: r.date, time: r.time, kind: r.kind, title: r.title, caseId: r.case_id, caseNumber: r.case_number, href: r.href, who: r.who, whoIds: r.who_ids ?? [] }));
}

const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Remarca um compromisso direto na Agenda. Audiência: data e hora (hearing_at, hora de Brasília). Prazo limite: data e hora opcional; o prazo interno
 * não pode ficar depois do novo limite. Prazo interno: data (não passa do limite). Acompanhamento: data (dia útil). Tudo vai para a Auditoria.
 */
export async function rescheduleEvent(actorId: string, input: { kind: AgendaKind; id: string; date: string; time?: string | null }) {
  const { kind, id } = input;
  const date = input.date.trim();
  const time = (input.time ?? '').trim() || null;
  if (!isValidDay(date)) return { ok: false as const, error: 'Informe uma data válida.' };
  if (time && !HOUR.test(time)) return { ok: false as const, error: 'Horário inválido (use HH:MM).' };

  if (kind === 'acompanhamento') {
    const [it] = await db.select().from(inboxItem).where(eq(inboxItem.id, id));
    if (!it) return { ok: false as const, error: 'Item não encontrado.' };
    if (date < todayInSaoPaulo()) return { ok: false as const, error: 'A data de acompanhamento não pode ser no passado.' };
    if (!isBusinessDay(date, await getHolidaySet())) return { ok: false as const, error: 'Escolha um dia útil (sem sábado, domingo ou feriado).' };
    await db.update(inboxItem).set({ followUpNext: date }).where(eq(inboxItem.id, id));
    await audit({ actorId, entity: 'inbox_item', entityId: id, action: 'update', diff: { followUpNext: { before: it.followUpNext, after: date } } });
    return { ok: true as const };
  }

  const [t] = await db.select().from(task).where(eq(task.id, id));
  if (!t) return { ok: false as const, error: 'Tarefa não encontrada.' };

  if (kind === 'audiencia') {
    if (!time) return { ok: false as const, error: 'Informe o horário da audiência.' };
    const before = t.hearingAt;
    await db.execute(sql`update task set hearing_at = (${`${date} ${time}`}::timestamp at time zone 'America/Sao_Paulo'), updated_at = now() where id = ${id}`);
    await audit({ actorId, entity: 'task', entityId: id, action: 'update', diff: { hearingAt: { before, after: `${date} ${time}` }, via: 'agenda' } });
    return { ok: true as const };
  }
  if (kind === 'prazo') {
    const err = checkInternalDue(date, t.internalDueDate);
    if (err) return { ok: false as const, error: `Prazo limite: ${err} Ajuste primeiro o prazo interno.` };
    await db.update(task).set({ dueDate: date, dueTime: time }).where(eq(task.id, id));
    await audit({ actorId, entity: 'task', entityId: id, action: 'update', diff: { dueDate: { before: t.dueDate, after: date }, dueTime: { before: t.dueTime, after: time }, via: 'agenda' } });
    return { ok: true as const };
  }
  const err = checkInternalDue(t.dueDate, date);
  if (err) return { ok: false as const, error: err };
  await db.update(task).set({ internalDueDate: date }).where(eq(task.id, id));
  await audit({ actorId, entity: 'task', entityId: id, action: 'update', diff: { internalDueDate: { before: t.internalDueDate, after: date }, via: 'agenda' } });
  return { ok: true as const };
}
