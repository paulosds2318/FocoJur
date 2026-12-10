import Link from 'next/link';
import { addDays } from '@/lib/deadlines';

export type TlTask = {
  id: string; title: string; status: string; createdDay: string; dueDate: string | null; internalDueDate: string | null;
  assignees: { id: string; name: string }[]; bucketId: string | null;
};
type Mode = 'month' | 'week';
export type TlGroup = 'resp' | 'col';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const diff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const WEEKS = { week: 2, month: 6 } as const;

/** Janela exibida: começa no domingo da semana de `anchor`; 2 semanas ("week") ou 6 semanas ("month"). */
export function timelineRange(mode: Mode, anchor: string) {
  const start = addDays(anchor, -dow(anchor));
  return { start, end: addDays(start, WEEKS[mode] * 7 - 1) };
}

/** Barra de uma tarefa: do cadastro até o prazo limite (a tarefa não tem data de início). Nulo quando não tem prazo ou está fora da janela. */
export function barOf(t: Pick<TlTask, 'createdDay' | 'dueDate'>, start: string, end: string) {
  if (!t.dueDate) return null;
  const s = t.createdDay > t.dueDate ? t.dueDate : t.createdDay;
  if (t.dueDate < start || s > end) return null;
  const cs = s < start ? start : s;
  const ce = t.dueDate > end ? end : t.dueDate;
  const n = diff(start, end) + 1;
  return { left: (diff(start, cs) / n) * 100, width: ((diff(cs, ce) + 1) / n) * 100, clippedLeft: s < start, clippedRight: t.dueDate > end };
}

/** Linha do tempo no padrão do Planner: uma barra por tarefa (cadastro → prazo limite), marca do prazo interno e da data de hoje, agrupada por responsável ou coluna. */
export function Timeline({ mode, anchor, today, tasks, buckets, group, href }: {
  mode: Mode; anchor: string; today: string; tasks: TlTask[]; buckets: Map<string, string>; group: TlGroup;
  href: (o: { modo?: Mode; ancora?: string; grupo?: TlGroup }) => string;
}) {
  const { start, end } = timelineRange(mode, anchor);
  const n = diff(start, end) + 1;
  const days = Array.from({ length: n }, (_, i) => addDays(start, i));
  const scheduled = tasks.filter((t) => t.dueDate);
  const unscheduled = tasks.filter((t) => !t.dueDate && t.status !== 'done');

  const groups = new Map<string, { label: string; items: TlTask[] }>();
  const put = (key: string, label: string, t: TlTask) => {
    const g = groups.get(key) ?? { label, items: [] };
    g.items.push(t);
    groups.set(key, g);
  };
  for (const t of scheduled) {
    if (!barOf(t, start, end)) continue;
    if (group === 'col') put(t.bucketId ?? '_', t.bucketId ? buckets.get(t.bucketId) ?? 'Coluna' : 'Sem bucket', t);
    else if (t.assignees.length) for (const a of t.assignees) put(a.id, a.name, t);
    else put('_', 'Sem responsável', t);
  }
  const ordered = [...groups.entries()].sort((a, b) => (a[0] === '_' ? 1 : b[0] === '_' ? -1 : a[1].label.localeCompare(b[1].label, 'pt-BR')));
  const btn = 'inline-flex min-h-9 items-center rounded-control border border-input-border bg-surface px-3 text-sm font-bold no-underline';
  const span = WEEKS[mode] * 7;
  const [sy, sm, sd] = start.split('-');
  const [ey, em, ed] = end.split('-');
  const todayPct = today >= start && today <= end ? ((diff(start, today) + 0.5) / n) * 100 : null;
  const pct = (d: string) => ((diff(start, d) + 0.5) / n) * 100;

  const color = (t: TlTask) => (t.status === 'done' ? 'border-border bg-surface-2 text-text-muted'
    : t.dueDate && t.dueDate < today ? 'border-danger bg-danger-bg text-danger'
    : t.dueDate === today ? 'border-warn bg-warn-bg text-warn' : 'border-primary bg-surface text-text');

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section className="card min-w-0 flex-[3_1_620px] p-3" aria-label="Linha do tempo das tarefas">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Link className={btn} href={href({ ancora: today })}>Hoje</Link>
          <Link className={btn} href={href({ ancora: addDays(anchor, -span) })} aria-label="Período anterior">‹</Link>
          <Link className={btn} href={href({ ancora: addDays(anchor, span) })} aria-label="Próximo período">›</Link>
          <h2 className="mx-1 text-base font-extrabold">{`${sd}/${sm}${sy !== ey ? `/${sy}` : ''} a ${ed}/${em}/${ey}`}</h2>
          <div className="ml-auto flex flex-wrap gap-1" role="group" aria-label="Período e agrupamento">
            {(['week', 'month'] as const).map((k) => (
              <Link key={k} href={href({ modo: k })} aria-current={mode === k ? 'true' : undefined} className={`${btn} ${mode === k ? 'border-text bg-text text-on-text hover:text-on-text' : ''}`}>{k === 'week' ? '2 semanas' : '6 semanas'}</Link>
            ))}
            {(['resp', 'col'] as const).map((k) => (
              <Link key={k} href={href({ grupo: k })} aria-current={group === k ? 'true' : undefined} className={`${btn} ${group === k ? 'border-primary bg-primary text-white hover:text-white' : ''}`}>{k === 'resp' ? 'Por responsável' : 'Por coluna'}</Link>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid border-b border-border" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
              {days.map((d) => (
                <div key={d} className={`px-0.5 py-1 text-center text-[11px] font-extrabold ${d === today ? 'text-primary' : 'text-soft'} ${[0, 6].includes(dow(d)) ? 'bg-surface-2' : ''}`}>
                  {d.slice(8) === '01' || d === start ? <span className="block">{MONTHS[Number(d.slice(5, 7)) - 1]}</span> : <span className="block">&nbsp;</span>}
                  {Number(d.slice(8))}
                </div>
              ))}
            </div>
            {ordered.length === 0 && <p className="p-4 text-sm text-text-muted">Nenhuma tarefa com prazo neste período.</p>}
            {ordered.map(([key, g]) => (
              <div key={key} className="border-b border-border">
                <h3 className="bg-surface-2 px-2 py-1 text-xs font-extrabold text-soft">{g.label} <span className="font-semibold text-text-muted">· {g.items.length}</span></h3>
                {g.items.map((t) => {
                  const b = barOf(t, start, end)!;
                  return (
                    <div key={t.id} className="relative h-8">
                      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-hidden="true">
                        {days.map((d) => <div key={d} className={[0, 6].includes(dow(d)) ? 'bg-surface-2/60' : ''} />)}
                      </div>
                      {todayPct !== null && <div className="absolute inset-y-0 w-px bg-primary" style={{ left: `${todayPct}%` }} aria-hidden="true" />}
                      <Link
                        href={`/tarefas/${t.id}`}
                        title={`${t.title}: aberta em ${t.createdDay.split('-').reverse().join('/')}, prazo limite ${t.dueDate!.split('-').reverse().join('/')}`}
                        className={`absolute top-1 flex h-6 items-center truncate border px-1.5 text-xs font-bold no-underline hover:no-underline ${color(t)} ${b.clippedLeft ? 'rounded-l-none' : 'rounded-l-md'} ${b.clippedRight ? 'rounded-r-none' : 'rounded-r-md'}`}
                        style={{ left: `${b.left}%`, width: `${b.width}%`, minWidth: '1.25rem' }}
                      >
                        {t.status === 'done' ? '✓ ' : ''}{t.title}
                      </Link>
                      {t.internalDueDate && t.internalDueDate >= start && t.internalDueDate <= end && (
                        <span className="pointer-events-none absolute top-0.5 h-7 w-0 border-l-2 border-dashed border-text" style={{ left: `${pct(t.internalDueDate)}%` }} title={`Prazo interno: ${t.internalDueDate.split('-').reverse().join('/')}`} aria-label="Prazo interno" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-text-muted">Cada barra vai da abertura da tarefa até o prazo limite (a tarefa não tem data de início). Linha tracejada = prazo interno; linha vermelha vertical = hoje. Vermelho = atrasada; amarelo = vence hoje. Clique na barra para abrir a tarefa.</p>
      </section>

      <aside className="card flex min-w-0 flex-[1_1_260px] flex-col gap-2 p-4" aria-label="Tarefas não agendadas">
        <h2 className="text-base font-extrabold">Tarefas não agendadas <span className="font-semibold text-text-muted">· {unscheduled.length}</span></h2>
        <p className="text-xs text-text-muted">Abertas e sem prazo limite: não aparecem como barra. Abra a tarefa para definir a data.</p>
        {unscheduled.length === 0 && <p className="text-sm text-text-muted">Nenhuma.</p>}
        <ul className="flex max-h-[28rem] flex-col gap-1.5 overflow-y-auto">
          {unscheduled.map((t) => <li key={t.id}><Link href={`/tarefas/${t.id}`} className="block rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm font-bold no-underline hover:border-primary hover:no-underline">{t.title}</Link></li>)}
        </ul>
      </aside>
    </div>
  );
}
