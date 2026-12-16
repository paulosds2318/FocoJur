import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { formatCaseNumber } from '@/lib/case-number';
import { todayInSaoPaulo, urgency } from '@/lib/deadlines';
import { dateBr, PORTFOLIO_LABEL } from '@/lib/format';
import { listPendingMovements, localHolidayWarnings } from '@/server/movements';
import { dashboardCounts, dueTodayAndLate, getHolidaySet } from '@/server/tasks';
import { SuggestionBox } from '../triagem/suggestion';
import { agendaFrom } from '@/server/agenda';
import { followUpsDueCount } from '@/server/inbox';
import { staleCaseCount } from '@/server/cases';
import { AgendaList } from './agenda-list';
import { Lembretes } from './lembretes';
import { RefreshButton } from '@/components/refresh-button';


export default async function InicioPage() {
  const session = await requireUser();
  const today = todayInSaoPaulo();
  const [counts, rows, holidays, suggestionsPage, warnFor, agenda, followUps, stale] = await Promise.all([
    dashboardCounts(today), dueTodayAndLate(today), getHolidaySet(),
    listPendingMovements({ withSuggestion: true }, { pageSize: 5 }), localHolidayWarnings(), agendaFrom(today), followUpsDueCount(), staleCaseCount(),
  ]);
  const weekEnd = new Date(new Date(`${today}T12:00:00Z`).getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const suggestions = suggestionsPage.rows;
  const canWrite = session.user.role !== 'viewer';
  const first = session.user.name.split(' ')[0];
  const hour = Number(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }).format(new Date()));
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const kpis = [
    { label: 'Prazos hoje', value: counts.prazosHoje, hint: 'Tarefas com prazo para hoje', danger: true, href: '/tarefas' },
    { label: 'Tarefas atrasadas', value: counts.atrasadas, hint: 'Prazo já vencido', danger: true, href: '/tarefas' },
    { label: 'Processos novos a cadastrar', value: counts.inbox, hint: 'Aguardando classificação em Distribuições', danger: false, href: '/triagem' },
    { label: 'Publicações pendentes', value: counts.movimentacoes, hint: 'Processos com atualização aguardando decisão', danger: false, href: '/publicacoes' },
    { label: 'Acompanhar hoje', value: followUps, hint: 'Distribuições com acompanhamento para hoje', danger: true, href: '/triagem' },
  ];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-brand">Foco Aluguel de Carros · Gestão do contencioso</span>
          <h1 className="text-[28px] font-extrabold leading-tight">{greeting}, {first}</h1>
          <p className="mt-1 text-[15px] font-bold text-text">
            {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'full' }).format(new Date())}
          </p>
          <p className="text-[13px] text-text-muted">Acompanhe os prazos, as publicações e as distribuições do contencioso.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefreshButton />
          <Lembretes userId={session.user.id} today={today} staleCount={stale}
            late={rows.filter((r) => r.dueDate !== null && r.dueDate < today).map((r) => ({ id: r.id, title: r.title, dueDate: r.dueDate as string, caseNumber: r.caseNumber, who: r.ownerName }))}
            upcoming={agenda.filter((e) => e.date <= weekEnd)} />
          <Link className="btn-secondary" href="/processos">Buscar processo</Link>
          <Link className="btn" href="/tarefas">Abrir tarefas</Link>
        </div>
      </header>

      <section aria-label="Resumo do dia" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="card flex flex-col gap-1.5 p-5 no-underline hover:border-primary">
            <div className="text-[13px] font-bold text-text-muted">{k.label}</div>
            <div className={`text-[34px] font-extrabold ${k.danger && k.value > 0 ? 'text-link' : 'text-text'}`}>{k.value}</div>
            <div className="text-[13px] text-text-muted">{k.hint}</div>
          </Link>
        ))}
      </section>

      <section className="card flex flex-col gap-3 p-5" aria-labelledby="t-prazos">
        <div className="flex items-center justify-between gap-3">
          <h2 id="t-prazos" className="text-lg font-extrabold">Prazos de hoje e atrasados</h2>
          <Link href="/tarefas" className="text-sm font-bold">Ver quadro completo</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Processo</th><th>Ato</th><th>Carteira</th><th>Prazo</th><th>Responsável</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={5} className="text-text-muted">Nenhum prazo para hoje. 🎉</td></tr>}
              {rows.map((r) => {
                const u = urgency(r.dueDate, today, holidays);
                return (
                  <tr key={r.id}>
                    <td>
                      {r.caseId ? <Link className="font-bold" href={`/processos/${r.caseId}`}>{formatCaseNumber(r.caseNumber ?? '')}</Link> : <span className="font-bold">Tarefa geral</span>}
                      <div className="text-xs text-text-muted">{r.plaintiff ? `${r.plaintiff} x Foco` : r.title}</div>
                    </td>
                    <td>{r.typeLabel ?? r.title}</td>
                    <td>{r.portfolio ? <span className="badge b-gray">{PORTFOLIO_LABEL[r.portfolio]}</span> : '—'}</td>
                    <td><span className={`badge ${u === 'late' || u === 'today' ? 'b-red' : 'b-yel'}`}>{u === 'today' ? 'Hoje' : `Atrasado (${dateBr(r.dueDate)})`}</span></td>
                    <td>{r.ownerName ?? 'Sem responsável'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card flex flex-col gap-3 p-5" aria-labelledby="t-agenda">
        <div className="flex flex-col gap-1">
          <h2 id="t-agenda" className="text-lg font-extrabold">Agenda</h2>
          <p className="text-[13px] text-text-muted">Audiências, prazos limite, prazos internos e acompanhamentos. Hoje e amanhã ficam destacados; filtre por período, tipo ou “só os meus”. Use “Remarcar” para mudar a data ou o horário sem sair daqui.</p>
        </div>
        <AgendaList items={agenda} today={today} userId={session.user.id} canWrite={canWrite} />
      </section>

      <section className="card flex flex-col gap-3 p-5" aria-labelledby="t-mov">
        <div className="flex flex-col gap-1">
          <h2 id="t-mov" className="text-lg font-extrabold">Movimentações com sugestão da IA</h2>
          <p className="text-[13px] text-text-muted">Nenhuma tarefa é criada sem a sua confirmação.</p>
        </div>
        {suggestions.length === 0 && <p className="text-sm text-text-muted">Nenhuma sugestão pendente.</p>}
        {suggestions.map((m) => (
          <article key={m.id} className="flex flex-col gap-2 rounded-xl border border-border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {m.caseId ? <Link className="text-sm font-extrabold" href={`/processos/${m.caseId}`}>{formatCaseNumber(m.caseNumber ?? '')}</Link> : <span className="text-sm font-extrabold">{m.title ?? 'Sem processo'}</span>}
              <span className="text-xs text-text-muted">{m.source} · {dateBr(m.occurredAt)}</span>
            </div>
            <p className="text-sm leading-normal">{m.aiSummary ?? m.rawText?.slice(0, 200)}</p>
            {canWrite && (
              <SuggestionBox movementId={m.id} suggestionId={m.sugId} act={m.sugAct} days={m.sugDays} dayCount={m.sugCount} dueDate={m.sugDue}
                dueLabel={dateBr(m.sugDue)} basis={m.sugBasis} confidence={m.sugConf ? Number(m.sugConf) : null} warn={warnFor(m.state)} />
            )}
          </article>
        ))}
        {suggestionsPage.total > suggestions.length && <Link href="/publicacoes?comprazo=1" className="text-sm font-bold">Ver todas em Publicações ({suggestionsPage.total})</Link>}
      </section>
    </>
  );
}
