import { sql } from 'drizzle-orm';
import { db } from '@/db';

export type AgendaKind = 'audiencia' | 'prazo' | 'interno' | 'acompanhamento';
export type AgendaEvent = {
  date: string; // YYYY-MM-DD (Brasília)
  time: string | null; // HH:MM
  kind: AgendaKind;
  title: string;
  caseId: string | null;
  caseNumber: string | null;
  href: string;
  who: string | null;
};

/**
 * Agenda: tudo o que está marcado de hoje em diante, sem limite de data (audiências, prazos limite, prazos internos das tarefas abertas
 * e os acompanhamentos de processos novos). Ordenada por dia e hora, para rolar como um calendário.
 */
export async function agendaFrom(today: string, limit = 1500): Promise<AgendaEvent[]> {
  const rows = await db.execute<{ date: string; time: string | null; kind: AgendaKind; title: string; case_id: string | null; case_number: string | null; href: string; who: string | null }>(sql`
    with t as (
      select t.id, t.title, t.case_id, t.due_date, t.internal_due_date, t.due_time, t.hearing_at, c.number as case_number,
        (select string_agg(u.name, ', ' order by ta.created_at) from task_assignee ta join "user" u on u.id = ta.user_id where ta.task_id = t.id) as who
      from task t left join "case" c on c.id = t.case_id
      where t.status not in ('done','cancelled')
    )
    select (hearing_at at time zone 'America/Sao_Paulo')::date::text as date, to_char(hearing_at at time zone 'America/Sao_Paulo', 'HH24:MI') as time,
      'audiencia' as kind, title, case_id, case_number, '/tarefas/' || id as href, who
      from t where hearing_at is not null and (hearing_at at time zone 'America/Sao_Paulo')::date >= ${today}::date
    union all
    select due_date::text, to_char(due_time, 'HH24:MI'), 'prazo', title, case_id, case_number, '/tarefas/' || id, who
      from t where due_date is not null and due_date >= ${today}::date
    union all
    select internal_due_date::text, null, 'interno', title, case_id, case_number, '/tarefas/' || id, who
      from t where internal_due_date is not null and internal_due_date >= ${today}::date
    union all
    select follow_up_next::text, null, 'acompanhamento', 'Acompanhar distribuição', null, case_number, '/triagem?item=' || id, null
      from inbox_item where status in ('new','in_review') and follow_up_next is not null and follow_up_next >= ${today}::date
    order by 1, 2 nulls first
    limit ${limit}
  `);
  return rows.rows.map((r) => ({ date: r.date, time: r.time, kind: r.kind, title: r.title, caseId: r.case_id, caseNumber: r.case_number, href: r.href, who: r.who }));
}
