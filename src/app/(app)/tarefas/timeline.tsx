import Link from 'next/link';
import { addDays } from '@/lib/deadlines';

export type TlTask = {
  id: string; title: string; status: string; createdDay: string; dueDate: string | null; internalDueDate: string | null;
  assignees: { id: string; name: string }[]; bucketId: string | null; typeLabel?: string | null; caseLabel?: string | null;
};
type Mode = 'month' | 'week';
export type TlGroup = 'resp' | 'col';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const STATUS_LABEL: Record<string, string> = { todo: 'A fazer', doing: 'Em andamento', review: 'Aguardando revisão', done: 'Concluída' };
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const diff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const br = (d: string) => d.split('-').reverse().join('/');
const WEEKS = { week: 2, month: 6 } as const;
const FIRST_ROWS = 12; // linhas mostradas de cada grupo; o resto fica atrás de "Mostrar mais"
const DAY_PX = 30; // largura mínima de cada dia; abaixo disso a tela rola na horizontal

/** Janela exibida: começa no domingo da semana anterior à de `anchor` (dá contexto do que acabou de passar); 2 ou 6 semanas no total. */
export function timelineRange(mode: Mode, anchor: string) {
  const start = addDays(anchor, -dow(anchor) - 7);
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

/** Cor da barra pelo estado: concluída, atrasada, vence hoje ou a situação da tarefa. */
export function barTone(t: Pick<TlTask, 'status' | 'dueDate'>, today: string) {
  if (t.status === 'done') return { cls: 'border-ok bg-ok-bg text-ok', label: 'Concluída' };
  if (t.dueDate && t.dueDate < today) return { cls: 'border-danger bg-danger text-white', label: 'Atrasada' };
  if (t.dueDate === today) return { cls: 'border-warn bg-warn-bg text-warn', label: 'Vence hoje' };
  if (t.status === 'doing') return { cls: 'border-ok bg-ok text-white', label: 'Em andamento' };
  if (t.status === 'review') return { cls: 'border-ai bg-ai text-white', label: 'Aguardando revisão' };
  return { cls: 'border-text-muted bg-text-muted text-white', label: 'A fazer' };
}

/** Linha do tempo no padrão do Planner: lista de tarefas à esquerda, barras (abertura → prazo limite) à direita, por responsável ou coluna. */
export function Timeline({ mode, anchor, today, tasks, buckets, group, href }: {
  mode: Mode; anchor: string; today: string; tasks: TlTask[]; buckets: Map<string, string>; group: TlGroup;
  href: (o: { modo?: Mode; ancora?: string; grupo?: TlGroup }) => string;
}) {
  const { start, end } = timelineRange(mode, anchor);
  const weeks = WEEKS[mode];
  const n = weeks * 7;
  const days = Array.from({ length: n }, (_, i) => addDays(start, i));
  const unscheduled = tasks.filter((t) => !t.dueDate && t.status !== 'done');

  const groups = new Map<string, { label: string; items: TlTask[] }>();
  const put = (key: string, label: string, t: TlTask) => {
    const g = groups.get(key) ?? { label, items: [] };
    g.items.push(t);
    groups.set(key, g);
  };
  let shown = 0;
  for (const t of tasks) {
    if (!barOf(t, start, end)) continue;
    shown++;
    if (group === 'col') put(t.bucketId ?? '_', t.bucketId ? buckets.get(t.bucketId) ?? 'Coluna' : 'Sem bucket', t);
    else if (t.assignees.length) for (const a of t.assignees) put(a.id, a.name, t);
    else put('_', 'Sem responsável', t);
  }
  const ordered = [...groups.entries()].sort((a, b) => (a[0] === '_' ? 1 : b[0] === '_' ? -1 : a[1].label.localeCompare(b[1].label, 'pt-BR')));
  for (const [, g] of ordered) g.items.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.title.localeCompare(b.title, 'pt-BR'));

  const btn = 'inline-flex min-h-9 items-center rounded-control border border-input-border bg-surface px-3 text-sm font-bold no-underline';
  const on = 'border-text bg-text text-on-text hover:text-on-text';
  const span = weeks * 7;
  const todayIdx = today >= start && today <= end ? diff(start, today) : null;
  const pct = (d: string) => ((diff(start, d) + 0.5) / n) * 100;
  const sm = start.slice(5, 7), em = end.slice(5, 7);
  const title = `${start.slice(8)}/${sm}${start.slice(0, 4) !== end.slice(0, 4) ? `/${start.slice(0, 4)}` : ''} a ${end.slice(8)}/${em}/${end.slice(0, 4)}`;

  // fundo da área das barras: linhas dos dias e sombra nos fins de semana (o período começa num domingo, então repete a cada 7 dias)
  const trackBg = {
    backgroundImage: `linear-gradient(to right, var(--color-border) 1px, transparent 1px), linear-gradient(to right, var(--color-surface-2) 0 ${100 / 7}%, transparent ${100 / 7}% ${600 / 7}%, var(--color-surface-2) ${600 / 7}% 100%)`,
    backgroundSize: `${100 / n}% 100%, ${100 / weeks}% 100%`,
  };
  const cols = 'grid-cols-[150px_1fr] sm:grid-cols-[250px_1fr]';

  // meses no cabeçalho: um rótulo em cada primeiro dia do mês (e no primeiro dia da janela)
  const firstMonths = days.map((d, i) => (d.slice(8) === '01' || i === 0 ? { i, label: `${MONTHS[Number(d.slice(5, 7)) - 1]}${d.slice(5, 7) === '01' || i === 0 ? ` ${d.slice(0, 4)}` : ''}` } : null)).filter(Boolean) as { i: number; label: string }[];
  // o rótulo da janela inicial some se o mês seguinte começa logo adiante (evita um texto por cima do outro)
  const monthCells = firstMonths.filter((m, k) => !(k === 0 && firstMonths[1] && firstMonths[1].i < 8));

  // uma linha: nome à esquerda; à direita o corpo da barra esmaecido (abertura → prazo) e só o dia do prazo limite sólido
  const row = (t: TlTask) => {
    const b = barOf(t, start, end)!;
    const tone = barTone(t, today);
    const done = t.status === 'done';
    const sub = [STATUS_LABEL[t.status] ?? t.status, `prazo ${br(t.dueDate!).slice(0, 5)}`, t.typeLabel].filter(Boolean).join(' · ');
    const capLeft = (diff(start, t.dueDate!) / n) * 100;
    const capFrac = b.clippedRight ? 0 : (100 / n / b.width) * 100; // fatia do prazo dentro da barra, em %
    return (
      <div key={t.id} className={`grid ${cols} border-t border-border/60 hover:bg-surface-2/50`}>
        <Link href={`/tarefas/${t.id}`} className="sticky left-0 z-10 block min-w-0 border-r border-border bg-surface px-2 py-1 no-underline hover:no-underline" title={`${t.title}${t.caseLabel ? `\nProcesso ${t.caseLabel}` : ''}\nPrazo limite: ${br(t.dueDate!)}`}>
          <span className="block truncate text-[13px] font-bold text-text">{t.title}</span>
          <span className="block truncate text-[11px] text-text-muted">{sub}</span>
        </Link>
        <div className="relative h-11" style={trackBg}>
          {todayIdx !== null && <div className="pointer-events-none absolute inset-y-0 z-0 w-0.5 bg-primary/70" style={{ left: `${pct(today)}%` }} aria-hidden="true" />}
          <Link
            href={`/tarefas/${t.id}`}
            title={`${t.title}\n${tone.label} · aberta em ${br(t.createdDay)} · prazo limite ${br(t.dueDate!)}${t.internalDueDate ? ` · interno ${br(t.internalDueDate)}` : ''}`}
            aria-label={`${t.title}: ${tone.label}, prazo limite ${br(t.dueDate!)}`}
            className={`absolute top-2.5 z-10 flex h-6 items-center justify-between gap-1 overflow-hidden border px-1.5 text-[11px] font-bold no-underline hover:no-underline hover:brightness-110 ${done ? `${tone.cls} shadow-sm` : `${tone.cls} opacity-30`} ${b.clippedLeft ? 'rounded-l-none' : 'rounded-l-md'} ${b.clippedRight ? 'rounded-r-none' : 'rounded-r-md'}`}
            style={{ left: `${b.left}%`, width: `${b.width}%`, minWidth: 8 }}
          >
            <span aria-hidden="true">{b.clippedLeft ? '◂' : done ? '✓' : ''}</span>
            <span aria-hidden="true">{b.clippedRight ? '▸' : ''}</span>
          </Link>
          {/* seta e data legíveis (a barra esmaecida não carrega texto) */}
          {!done && b.clippedLeft && <span className="pointer-events-none absolute top-2.5 z-20 flex h-6 items-center pl-1.5 text-[11px] font-bold text-text-muted" style={{ left: `${b.left}%` }} aria-hidden="true">◂</span>}
          {!done && b.clippedRight && (
            <>
              <span className={`pointer-events-none absolute top-2.5 z-20 h-6 w-1.5 -translate-x-full border ${tone.cls}`} style={{ left: `${b.left + b.width}%` }} aria-hidden="true" />
              <span className="pointer-events-none absolute top-2.5 z-20 flex h-6 -translate-x-full items-center whitespace-nowrap pr-2.5 text-[11px] font-extrabold text-text" style={{ left: `${b.left + b.width}%` }} aria-hidden="true">prazo {br(t.dueDate!).slice(0, 5)} ▸</span>
            </>
          )}
          {!done && !b.clippedRight && (
            <>
              <span className={`pointer-events-none absolute top-2.5 z-20 h-6 rounded-r-md border ${tone.cls}`} style={{ left: `${capLeft}%`, width: `${100 / n}%`, minWidth: 8 }} aria-hidden="true" />
              {capFrac > 0 && b.width > 9 && (
                <span className="pointer-events-none absolute top-2.5 z-20 flex h-6 -translate-x-full items-center whitespace-nowrap pr-1 text-[11px] font-extrabold text-text" style={{ left: `${capLeft}%` }} aria-hidden="true">{br(t.dueDate!).slice(0, 5)}</span>
              )}
            </>
          )}
          {done && !b.clippedRight && b.width > 9 && (
            <span className="pointer-events-none absolute top-2.5 z-20 flex h-6 items-center pr-1.5 text-[11px] font-bold text-ok" style={{ left: `${b.left + b.width}%`, transform: 'translateX(-100%)' }} aria-hidden="true">{br(t.dueDate!).slice(0, 5)}</span>
          )}
          {t.internalDueDate && t.internalDueDate >= start && t.internalDueDate <= end && (
            <span className="pointer-events-none absolute top-[13px] z-20 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-2 border-text bg-surface" style={{ left: `${pct(t.internalDueDate)}%` }} title={`Prazo interno: ${br(t.internalDueDate)}`} aria-label={`Prazo interno ${br(t.internalDueDate)}`} />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="card min-w-0 p-3" aria-label="Linha do tempo das tarefas">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Link className={btn} href={href({ ancora: today })}>Hoje</Link>
          <Link className={btn} href={href({ ancora: addDays(anchor, -span) })} aria-label="Período anterior">‹</Link>
          <Link className={btn} href={href({ ancora: addDays(anchor, span) })} aria-label="Próximo período">›</Link>
          <h2 className="mx-1 text-base font-extrabold">{title}</h2>
          <span className="text-sm text-text-muted">{shown} tarefa{shown === 1 ? '' : 's'} com prazo neste período</span>
          <div className="ml-auto flex flex-wrap gap-1" role="group" aria-label="Período e agrupamento">
            {(['week', 'month'] as const).map((k) => (
              <Link key={k} href={href({ modo: k })} aria-current={mode === k ? 'true' : undefined} className={`${btn} ${mode === k ? on : ''}`}>{k === 'week' ? '2 semanas' : '6 semanas'}</Link>
            ))}
            <span className="mx-1 w-px self-stretch bg-border" aria-hidden="true" />
            {(['resp', 'col'] as const).map((k) => (
              <Link key={k} href={href({ grupo: k })} aria-current={group === k ? 'true' : undefined} className={`${btn} ${group === k ? on : ''}`}>{k === 'resp' ? 'Por responsável' : 'Por coluna'}</Link>
            ))}
          </div>
        </div>

        <p className="mb-1 text-xs font-bold text-text-muted sm:hidden">Deslize para o lado para ver os demais dias. A coluna de tarefas fica fixa.</p>
        <div className="max-h-[72vh] overflow-auto rounded-control border border-border">
          <div style={{ minWidth: 250 + n * DAY_PX }}>
            {/* cabeçalho fixo no alto */}
            <div className={`sticky top-0 z-30 grid ${cols} border-b border-border bg-surface`}>
              <div className="sticky left-0 z-40 flex items-end border-r border-border bg-surface px-2 pb-1 text-xs font-extrabold text-soft">Tarefa</div>
              <div>
                <div className="relative h-5 border-b border-border">
                  {monthCells.map((m) => <span key={m.i} className="absolute top-0.5 whitespace-nowrap pl-1 text-[11px] font-extrabold uppercase tracking-wide text-soft" style={{ left: `${(m.i / n) * 100}%` }}>{m.label}</span>)}
                </div>
                <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
                  {days.map((d, i) => {
                    const isToday = i === todayIdx;
                    return (
                      <div key={d} className={`py-0.5 text-center leading-tight ${[0, 6].includes(dow(d)) ? 'bg-surface-2' : ''}`}>
                        <span className="block text-[10px] font-bold text-text-muted">{WD[dow(d)]}</span>
                        <span className={`mx-auto block w-fit min-w-5 rounded-full px-1 text-[11px] font-extrabold ${isToday ? 'bg-primary text-white' : 'text-soft'}`}>{Number(d.slice(8))}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {ordered.length === 0 && <p className="p-6 text-center text-sm text-text-muted">Nenhuma tarefa com prazo neste período. Use ‹ › para navegar ou troque para 6 semanas.</p>}
            {ordered.map(([key, g]) => {
              const late = g.items.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < today).length;
              return (
                <details key={key} open className="group border-b border-border last:border-b-0">
                  <summary className="sticky left-0 z-20 flex cursor-pointer list-none items-center gap-2 bg-surface-2 px-2 py-1.5 text-sm font-extrabold [&::-webkit-details-marker]:hidden">
                    <span className="inline-block text-xs text-text-muted transition-transform group-open:rotate-90" aria-hidden="true">▸</span>
                    {g.label}
                    <span className="font-semibold text-text-muted">· {g.items.length}</span>
                    {late > 0 && <span className="rounded-full bg-danger-bg px-2 text-xs font-bold text-danger">{late} atrasada{late === 1 ? '' : 's'}</span>}
                  </summary>
                  {g.items.slice(0, FIRST_ROWS).map(row)}
                  {g.items.length > FIRST_ROWS && (
                    <details className="border-t border-border/60">
                      <summary className="sticky left-0 z-10 w-fit cursor-pointer px-3 py-1.5 text-xs font-bold text-primary">Mostrar mais {g.items.length - FIRST_ROWS} de {g.label}</summary>
                      {g.items.slice(FIRST_ROWS).map(row)}
                    </details>
                  )}
                </details>
              );
            })}
          </div>
        </div>

        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted" aria-label="Legenda">
          {[['border-text-muted bg-text-muted', 'A fazer'], ['border-ok bg-ok', 'Em andamento'], ['border-ai bg-ai', 'Aguardando revisão'], ['border-danger bg-danger', 'Atrasada'], ['border-warn bg-warn-bg', 'Vence hoje'], ['border-ok bg-ok-bg', 'Concluída']].map(([c, l]) => (
            <li key={l} className="flex items-center gap-1.5"><span className={`inline-block h-3 w-5 rounded-sm border ${c}`} aria-hidden="true" />{l}</li>
          ))}
          <li className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rotate-45 border-2 border-text bg-surface" aria-hidden="true" />Prazo interno</li>
          <li className="flex items-center gap-1.5"><span className="inline-block h-3.5 w-0.5 bg-primary/70" aria-hidden="true" />Hoje</li>
          <li>◂ ▸ continua fora do período</li>
        </ul>
        <p className="mt-1 text-xs text-text-muted">Cada barra vai da abertura da tarefa (parte clara) até o prazo limite (bloco forte; a tarefa não tem data de início). Clique no nome ou na barra para abrir a tarefa; clique no nome do grupo para recolher.</p>
      </section>

      <aside className="card flex min-w-0 flex-col gap-2 p-4" aria-label="Tarefas não agendadas">
        <h2 className="text-base font-extrabold">Tarefas não agendadas <span className="font-semibold text-text-muted">· {unscheduled.length}</span></h2>
        <p className="text-xs text-text-muted">Abertas e sem prazo limite: não aparecem como barra. Abra a tarefa para definir a data.</p>
        {unscheduled.length === 0 && <p className="text-sm text-text-muted">Nenhuma.</p>}
        <ul className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
          {unscheduled.map((t) => <li key={t.id}><Link href={`/tarefas/${t.id}`} className="block rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm font-bold no-underline hover:border-primary hover:no-underline">{t.title}</Link></li>)}
        </ul>
      </aside>
    </div>
  );
}
