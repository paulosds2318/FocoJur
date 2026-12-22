import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { BatchBar } from '@/components/batch-bar';
import { Pager } from '@/components/pager';
import { SelectAll } from '@/components/select-all';
import { requireUser } from '@/lib/auth/session';
import { formatCaseNumber } from '@/lib/case-number';
import { dateBr, dateTimeBr, eventAtFrom, PORTFOLIO_LABEL, publishedBr } from '@/lib/format';
import { parsePage } from '@/lib/pagination';
import { alertHistory, alertTotals, daysPending, describeAlertEvent, getAlert, listAlerts, type AlertRow, type AlertView } from '@/server/alerts';
import { ownersForReview } from '@/server/inbox';
import { getLookups } from '@/server/lookups';
import { describeUpdate } from '@/lib/update-detail';
import { DISCARD_REASONS, listCaseMovements, localHolidayWarnings, openTasksForAlert } from '@/server/movements';
import { batchAction, generateAiAction, generateAiBatchAction } from '../triagem/actions';
import { DiscardBox, LinkBox, SuggestionBox, TaskBox, UpdateTaskBox } from '../triagem/suggestion';
import { RefreshButton } from '@/components/refresh-button';
import { CloseTabButton } from '@/components/close-tab-button';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const SOURCES: Record<string, string> = { djen: 'DJEN', projuris: 'Projuris', domicilio: 'Domicílio Judicial', datajud: 'DataJud', portal: 'Portal do tribunal' };
const VIEWS: [AlertView, string][] = [['pending', 'Pendentes'], ['handled', 'Tratadas'], ['all', 'Todas']];
const DAYS: [string, string][] = [['1', 'Hoje'], ['7', '7 dias'], ['15', '15 dias'], ['30', '30 dias'], ['60', '60 dias'], ['90', '90 dias']];
const OUTCOME: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pendente', cls: 'b-red' }, task_created: { label: 'Tarefa criada', cls: 'b-teal' },
  discarded: { label: 'Ignorado', cls: 'b-gray' }, linked: { label: 'Lido', cls: 'b-gray' },
};
const snippet = (r: AlertRow) => {
  if (r.aiSummary) return r.aiSummary.replace(/\s+/g, ' ').slice(0, 130);
  const d = describeUpdate(r.rawText, r.title);
  return `${d.headline}${d.teor ? ` — ${d.teor}` : ''}`.slice(0, 130);
};

/** Gerar resumo e prazo em massa (várias chamadas à IA) roda dentro desta página: precisa dos 300 s da Vercel. */
export const maxDuration = 300;

export default async function PublicacoesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireUser();
  const sp = await searchParams;
  const view = (VIEWS.some(([k]) => k === one(sp.vista)) ? one(sp.vista) : 'pending') as AlertView;
  const f = {
    view, source: one(sp.fonte), state: one(sp.uf), portfolio: one(sp.carteira), unlinked: one(sp.semprocesso) === '1', withSuggestion: one(sp.comprazo) === '1',
    outcome: one(sp.desfecho), decidedBy: one(sp.por), from: one(sp.de), to: one(sp.ate), pubFrom: one(sp.pubde), pubTo: one(sp.pubate),
    days: DAYS.some(([k]) => k === one(sp.dias)) ? Number(one(sp.dias)) : undefined,
  };
  const canWrite = session.user.role !== 'viewer';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [data, totals, warnFor, lk, people] = await Promise.all([
    listAlerts(f, { page: parsePage(sp.p) }), alertTotals(), localHolidayWarnings(), getLookups(['task_type']), ownersForReview(),
  ]);
  const types = lk.task_type.map((t) => ({ id: t.id, label: t.label, description: t.description }));
  const owners = people.map((u) => ({ id: u.id, label: u.name }));
  const rows = data.rows;

  // detalhe: a lista abre cada publicação em outra aba do navegador (`?item=`); nessa aba aparece só o detalhe, sem a lista ao lado
  const wanted = one(sp.item);
  // item pedido: na lista; senão busca direto (atualização agrupada dentro de outro alerta, ou já tratada); sem pedido, o primeiro
  const detailMode = Boolean(wanted);
  const sel = detailMode ? (rows.find((r) => r.id === wanted) ?? (await getAlert(wanted))) : null;
  const history = sel ? await alertHistory(sel.id) : [];
  const detail = sel ? describeUpdate(sel.rawText, sel.title) : null;
  // histórico das publicações do processo (pendentes e já tratados), do mais recente ao mais antigo
  const timeline = sel?.caseId ? (await listCaseMovements(sel.caseId)).slice(0, 30) : [];
  const novos = timeline.filter((m) => m.status === 'pending').length;
  const openTasks =sel?.caseId && sel.status === 'pending' ? await openTasksForAlert(sel.caseId) : [];

  const chip = (on: boolean) => `inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-bold no-underline ${on ? 'border-text bg-text text-on-text hover:text-on-text' : 'border-input-border bg-surface text-soft'}`;
  const base = { vista: view === 'pending' ? '' : view, fonte: f.source, uf: f.state, carteira: f.portfolio, semprocesso: f.unlinked ? '1' : '', comprazo: f.withSuggestion ? '1' : '', desfecho: f.outcome, por: f.decidedBy, de: f.from, ate: f.to, pubde: f.pubFrom, pubate: f.pubTo, dias: f.days ? String(f.days) : '' };
  const href = (o: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...o })) if (v) p.set(k, v);
    const q = p.toString();
    return q ? `/publicacoes?${q}` : '/publicacoes';
  };
  const handled = view !== 'pending';
  const atualizada = one(sp.atualizada) === '1';
  const criada = /^\d{4}-\d{2}-\d{2}$/.test(one(sp.criada)) ? one(sp.criada) : '';

  const panel = sel ? (
            <aside key={sel.id} className="card flex min-w-0 flex-[3_1_460px] flex-col gap-4 p-5" aria-label="Detalhe da publicação">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {sel.caseId ? <Link className="text-[17px] font-extrabold" href={`/processos/${sel.caseId}`}>{formatCaseNumber(sel.caseNumber ?? '')}</Link> : <span className="text-[17px] font-extrabold">{sel.title ?? 'Sem processo vinculado'}</span>}
                  <span className={`badge ${(OUTCOME[sel.status] ?? OUTCOME.pending).cls}`}>{(OUTCOME[sel.status] ?? OUTCOME.pending).label}</span>
                  {sel.portfolio && <span className="badge b-gray">{PORTFOLIO_LABEL[sel.portfolio]}</span>}
                  {sel.termId && <span className="badge b-gray">Termo monitorado</span>}
                </div>
                <span className="text-[13px] text-text-muted">{SOURCES[sel.source]} · publicado em {publishedBr(sel.occurredAt)}{eventAtFrom(sel.rawText) ? ` · evento em ${eventAtFrom(sel.rawText)}` : ''}{sel.state ? ` · ${sel.state}` : ''}</span>
              </div>

              {sel.flagNote && (
                <p role="status" className="rounded-control bg-warn-bg px-3.5 py-2.5 text-sm font-bold text-warn">{sel.flagNote}</p>
              )}

              {sel.status === 'pending' && sel.groupCount > 1 && (
                <p role="status" className="rounded-control bg-warn-bg px-3.5 py-2.5 text-sm font-bold text-warn">
                  Chegou novo neste processo: {sel.groupCount} atualizações aguardam decisão (a mais recente é de {publishedBr(sel.occurredAt)}). Decidir esta publicação vale para todas elas; o histórico está abaixo.
                </p>
              )}

              {sel.status !== 'pending' && (
                <div className="rounded-control bg-bg px-3.5 py-3 text-sm leading-normal">
                  <div className="text-xs font-extrabold text-text-muted">Decisão</div>
                  {sel.groupedWith && <p className="text-xs font-bold text-text-muted">Tratado junto com outra atualização do mesmo processo.</p>}
                  {sel.status === 'task_created' && (
                    <p>
                      <strong>{sel.taskUpdated ? 'Tarefa existente atualizada' : 'Tarefa criada'}</strong>{sel.taskTitle ? <>: {sel.taskId ? <Link className="font-bold" href={`/tarefas/${sel.taskId}`}>{sel.taskTitle}</Link> : sel.taskTitle}</> : ''}
                      {sel.taskDue ? <> · prazo limite {dateBr(sel.taskDue)}</> : ''}{sel.taskInternalDue ? <> · prazo interno {dateBr(sel.taskInternalDue)}</> : ''}.
                    </p>
                  )}
                  {sel.status === 'discarded' && <p><strong>Ignorado</strong>{sel.discardReason ? <>: {sel.discardReason}</> : ''}.</p>}
                  {sel.status === 'linked' && <p><strong>Lido</strong> (marcação antiga, sem tarefa).</p>}
                  <p className="text-xs text-text-muted">Por {sel.readerName ?? '—'} em {dateTimeBr(sel.readAt)}.</p>
                </div>
              )}

              {detail && (
                <div className="flex flex-col gap-2 rounded-control border border-border px-3.5 py-3">
                  <div className="text-xs font-extrabold text-text-muted">O que chegou de novo</div>
                  <p className="text-[15px] font-extrabold">{detail.headline}</p>
                  <dl className="grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                    {detail.organ && <><dt className="font-bold text-text-muted">Órgão</dt><dd>{detail.organ}</dd></>}
                    {detail.parties.length > 0 && <><dt className="font-bold text-text-muted">Partes</dt><dd>{detail.parties.map((p) => `${p.role}: ${p.name}`).join(' · ')}</dd></>}
                    <dt className="font-bold text-text-muted">Publicado</dt><dd>{publishedBr(sel.occurredAt)} · via {SOURCES[sel.source]}</dd>
                    {sel.alsoSeen.length > 0 && <><dt className="font-bold text-text-muted">Também recebido por</dt><dd>{sel.alsoSeen.map((x) => SOURCES[x] ?? x).join(', ')} (mesma atualização, sem alerta repetido)</dd></>}
                    {eventAtFrom(sel.rawText) && <><dt className="font-bold text-text-muted">Evento no tribunal</dt><dd>{eventAtFrom(sel.rawText)}</dd></>}
                  </dl>
                  {detail.highlights.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <div className="text-xs font-extrabold text-warn">Pontos de atenção</div>
                      <ul className="list-disc pl-5 text-sm leading-normal">{detail.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                    </div>
                  )}
                  {detail.teor && <p className="text-sm leading-normal text-soft">{detail.teor}</p>}
                </div>
              )}
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-ai">Resumo da IA</div>
                  {canWrite && sel.status === 'pending' && (
                    <ActionForm action={generateAiAction} submitLabel={sel.aiSummary ? 'Gerar de novo com a IA' : 'Gerar resumo e prazo com a IA'} variant="btn-secondary" pendingLabel="Consultando a IA…" className="flex">
                      <input type="hidden" name="movementId" value={sel.id} />
                    </ActionForm>
                  )}
                </div>
                <div className="text-sm leading-normal">{sel.aiSummary ?? <span className="text-text-muted">Sem resumo (IA não configurada ou ainda não processado).</span>}</div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-xs font-extrabold text-text-muted">Texto original</div>
                <div className="max-h-72 overflow-auto rounded-control bg-bg px-3 py-2.5 text-[13px] leading-normal text-soft">{sel.rawText}</div>
              </div>

              {canWrite && sel.status === 'pending' && (
                <>
                  <SuggestionBox
                    movementId={sel.id} suggestionId={sel.sugId} act={sel.sugAct} days={sel.sugDays} dayCount={sel.sugCount} dueDate={sel.sugDue}
                    dueLabel={dateBr(sel.sugDue)} basis={sel.sugBasis} confidence={sel.sugConf ? Number(sel.sugConf) : null} warn={warnFor(sel.state)}
                  />
                  {sel.caseId ? (
                    <>
                      {openTasks.length > 0 && (
                        <div className="flex flex-col gap-2 border-t border-border pt-3">
                          <h3 className="text-sm font-extrabold">Este processo já tem tarefa aberta: atualizar a existente</h3>
                          <UpdateTaskBox movementId={sel.id} tasks={openTasks.map((t) => ({ id: t.id, label: `${t.title}${t.dueDate ? ` · prazo ${dateBr(t.dueDate)}` : ''}` }))} />
                        </div>
                      )}
                      <div className="flex flex-col gap-2 border-t border-border pt-3">
                        <h3 className="text-sm font-extrabold">{openTasks.length > 0 ? 'Ou criar uma nova tarefa' : 'Criar tarefa'}</h3>
                        <TaskBox alwaysOpen back="publicacoes" movementId={sel.id} defaultTitle={sel.sugAct ?? sel.title ?? ''} types={types} owners={owners} />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2 border-t border-border pt-3">
                      <p className="text-xs text-text-muted">Para criar tarefa, vincule esta publicação a um processo cadastrado.</p>
                      <LinkBox movementId={sel.id} />
                    </div>
                  )}
                  <div className="flex flex-col gap-2 border-t border-border pt-3">
                    <h3 className="text-sm font-extrabold">Ou ignorar</h3>
                    <DiscardBox movementId={sel.id} reasons={DISCARD_REASONS} />
                  </div>
                </>
              )}

              {timeline.length > 1 && (
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <h3 className="text-sm font-extrabold">Histórico das publicações deste processo ({timeline.length}{novos > 0 ? ` · ${novos} pendente${novos > 1 ? 's' : ''}` : ''})</h3>
                  <ol className="flex max-h-96 flex-col gap-2 overflow-auto">
                    {timeline.map((m) => (
                      <li key={m.id} className={`rounded-control border px-3 py-2 text-[13px] ${m.id === sel.id ? 'border-primary' : 'border-border'}`}>
                        <details open={m.status === 'pending' && m.id !== sel.id}>
                          <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                            <strong>{dateBr(m.occurredAt.toISOString().slice(0, 10))}</strong>
                            <span className={`badge ${(OUTCOME[m.status] ?? OUTCOME.pending).cls}`}>{m.status === 'pending' ? 'Pendente · novo' : (OUTCOME[m.status] ?? OUTCOME.pending).label}</span>
                            {m.id === sel.id && <span className="badge b-gray">este</span>}
                            <span className="text-soft">{describeUpdate(m.rawText, m.title).headline}</span>
                          </summary>
                          <p className="mt-1.5 max-h-40 overflow-auto leading-normal text-soft">{(m.aiSummary ?? m.rawText ?? '').slice(0, 900)}</p>
                          {m.id !== sel.id && <Link className="text-xs font-bold" href={href({ item: m.id })}>Abrir esta atualização</Link>}
                        </details>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="flex flex-col gap-1.5 border-t border-border pt-3">
                <h3 className="text-sm font-extrabold">Histórico da publicação</h3>
                <ol className="flex flex-col gap-1 text-[13px] text-soft">
                  <li>{dateTimeBr(sel.arrivedAt)} · Chegou ao FocoJur por {SOURCES[sel.source]} (publicação de {publishedBr(sel.occurredAt)})</li>
                  {history.map((h) => <li key={h.id}>{dateTimeBr(h.at)} · {h.actorName ?? 'Sistema'}: {describeAlertEvent(h.diff)}</li>)}
                  {sel.status === 'pending' && <li className="font-bold text-danger">Aguardando decisão{daysPending(sel.arrivedAt) > 0 ? ` há ${daysPending(sel.arrivedAt)} ${daysPending(sel.arrivedAt) === 1 ? 'dia' : 'dias'}` : ' (chegou hoje)'}</li>}
                </ol>
              </div>
            </aside>
  ) : null;

  if (detailMode) {
    return (
      <>
        <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <h1 className="text-[28px] font-extrabold">Publicação</h1>
          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton />
            <Link className="btn-secondary" href={href({ item: '' })}>Ver a lista de publicações</Link>
            <CloseTabButton />
          </div>
        </header>
        {criada && <p role="status" className="rounded-control bg-ok-bg px-3.5 py-2.5 text-sm font-bold text-ok">Tarefa criada com prazo limite em {dateBr(criada)}. A publicação ficou como lida.</p>}
        {atualizada && <p role="status" className="rounded-control bg-ok-bg px-3.5 py-2.5 text-sm font-bold text-ok">Tarefa existente atualizada. A publicação ficou como lida.</p>}
        {panel ?? <section className="card p-5 text-sm text-text-muted">Publicação não encontrada. Ela pode ter sido removida.</section>}
      </>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
        <h1 className="text-[28px] font-extrabold">Publicações</h1>
        <p className="text-[15px] text-text-muted">
          Cada processo já cadastrado tem uma publicação só na fila: se chega outra atualização dele enquanto ela espera, entra na mesma (marcada como "chegou novo") e o histórico fica dentro dela. A publicação fica em <strong>Pendentes</strong> até alguém decidir: criar a tarefa (ela vira lida) ou ignorar com motivo.
          Em <strong>Tratadas</strong> está o histórico do que já foi decidido. Processos que ainda não existem no FocoJur ficam em Distribuições.
        </p>
      </div><div className="print:hidden"><RefreshButton /></div></header>

      {criada && <p role="status" className="rounded-control bg-ok-bg px-3.5 py-2.5 text-sm font-bold text-ok">Tarefa criada com prazo limite em {dateBr(criada)}. A publicação ficou como lida.</p>}

      {atualizada && <p role="status" className="rounded-control bg-ok-bg px-3.5 py-2.5 text-sm font-bold text-ok">Tarefa existente atualizada. A publicação ficou como lida.</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Situação das publicações" className="flex flex-wrap gap-2">
          {VIEWS.map(([k, l]) => (
            <Link key={k} className={chip(view === k)} aria-current={view === k ? 'true' : undefined} href={href({ vista: k === 'pending' ? '' : k, item: '', p: '', desfecho: '', por: '', de: '', ate: '' })}>
              {l}{k === 'pending' ? ` · ${totals.pending}` : k === 'handled' ? ` · ${totals.handled}` : ` · ${totals.pending + totals.handled}`}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!handled && <Link className={chip(f.withSuggestion)} href={href({ comprazo: f.withSuggestion ? '' : '1', p: '', item: '' })}>Com prazo sugerido</Link>}
          <Link className={chip(f.unlinked)} href={href({ semprocesso: f.unlinked ? '' : '1', p: '', item: '' })}>Sem processo vinculado</Link>
        </div>
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-3.5" aria-label="Filtros">
        {base.vista && <input type="hidden" name="vista" value={base.vista} />}
        {f.unlinked && <input type="hidden" name="semprocesso" value="1" />}
        {f.withSuggestion && !handled && <input type="hidden" name="comprazo" value="1" />}
        <label className="flex flex-col gap-1"><span className="label">Fonte</span>
          <select className="input w-44" name="fonte" defaultValue={f.source}><option value="">Todas</option>{Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex flex-col gap-1"><span className="label">UF</span><input className="input w-16" name="uf" maxLength={2} defaultValue={f.state} /></label>
        {handled && (
          <>
            <label className="flex flex-col gap-1"><span className="label">Desfecho</span>
              <select className="input w-40" name="desfecho" defaultValue={f.outcome}><option value="">Todos</option><option value="task_created">Tarefa criada</option><option value="discarded">Ignorado</option><option value="linked">Lido (antigo)</option></select></label>
            <label className="flex flex-col gap-1"><span className="label">Decidido por</span>
              <select className="input w-44" name="por" defaultValue={f.decidedBy}><option value="">Qualquer pessoa</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            <label className="flex flex-col gap-1"><span className="label">Tratada de</span><input className="input" type="date" name="de" defaultValue={f.from} /></label>
            <label className="flex flex-col gap-1"><span className="label">até</span><input className="input" type="date" name="ate" defaultValue={f.to} /></label>
          </>
        )}
        <label className="flex flex-col gap-1"><span className="label">Publicada de</span><input className="input" type="date" name="pubde" defaultValue={f.pubFrom} max={today} /></label>
        <label className="flex flex-col gap-1"><span className="label">até</span><input className="input" type="date" name="pubate" defaultValue={f.pubTo} max={today} /></label>
        <label className="flex flex-col gap-1"><span className="label">Ou período rápido</span>
          <select className="input w-40" name="dias" defaultValue={f.days ? String(f.days) : ''}><option value="">Todo o período</option>{DAYS.map(([k, l]) => <option key={k} value={k}>{k === '1' ? 'Hoje' : `Últimos ${l}`}</option>)}</select></label>
        <button className="btn-secondary" type="submit">Filtrar</button>
        {(f.source || f.state || f.days || f.outcome || f.decidedBy || f.from || f.to || f.pubFrom || f.pubTo) && <Link className="text-sm font-bold" href={href({ fonte: '', uf: '', dias: '', desfecho: '', por: '', de: '', ate: '', pubde: '', pubate: '', p: '', item: '' })}>Limpar filtros</Link>}
      </form>

      <form id="batch" action={batchAction} />
      {data.total === 0 ? (
        <section className="card p-5 text-sm text-text-muted">
          {view === 'pending' ? 'Nenhuma publicação pendente. As publicações e movimentações chegam pelos conectores.' : 'Nenhuma publicação tratada para esses filtros.'}
        </section>
      ) : (
        <div>
          <section className="card min-w-0 p-2 pb-0" aria-label="Lista de publicações">
            {canWrite && view === 'pending' && (
              <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <SelectAll name="ids" form="batch" />
                <span className="text-xs text-text-muted">Marque publicações para ignorar vários de uma vez.</span>
              </div>
            )}
            <ul className="flex flex-col">
              {rows.map((r) => {
                const st = OUTCOME[r.status] ?? OUTCOME.pending;
                return (
                  <li key={r.id} className="flex gap-3 border-t border-border px-3 py-3">
                    {canWrite && view === 'pending' && <input form="batch" type="checkbox" name="ids" value={r.id} aria-label="Selecionar item" className="mt-1 size-[18px] shrink-0 accent-primary" />}
                    <Link href={href({ item: r.id })} target="_blank" rel="noopener noreferrer" title="Abre em uma nova aba" className="flex min-w-0 flex-1 flex-col gap-1 no-underline hover:no-underline">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-text">{r.caseId ? formatCaseNumber(r.caseNumber ?? '') : (r.title ?? 'Sem processo vinculado')}</span>
                        {view !== 'pending' && <span className={`badge ${st.cls}`}>{st.label}</span>}
                        {!r.caseId && <span className="badge b-red">Sem processo</span>}
                        {r.flag === 'closed_case' && <span className="badge b-gray">Processo encerrado</span>}
                        {r.flag === 'discarded_number' && <span className="badge b-gray">Ignorado antes</span>}
                        {view === 'pending' && r.groupCount > 1 && <span className="badge b-yel">Chegou novo · {r.groupCount} atualizações</span>}
                      </span>
                      <span className="text-[13px] leading-snug text-soft">{snippet(r) || '—'}</span>
                      <span className="text-xs text-text-muted">{SOURCES[r.source]} · chegou em {dateTimeBr(r.arrivedAt)}{r.state ? ` · ${r.state}` : ''}{view !== 'pending' && r.readAt ? ` · tratado em ${dateTimeBr(r.readAt)}` : ''}</span>
                      {r.status === 'pending' && <span className={`text-xs font-bold ${daysPending(r.firstArrivedAt) >= 2 ? 'text-danger' : 'text-warn'}`}>{daysPending(r.firstArrivedAt) === 0 ? 'Chegou hoje' : `Pendente há ${daysPending(r.firstArrivedAt)} ${daysPending(r.firstArrivedAt) === 1 ? 'dia' : 'dias'}`}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pager page={data.page} size={data.pageSize} total={data.total} href={(p) => href({ p: String(p), item: '' })} label="publicações" />
          </section>

        </div>
      )}
      {canWrite && view === 'pending' && data.total > 0 && <BatchBar name="ids" form="batch" reasons={DISCARD_REASONS} aiAction={generateAiBatchAction} />}
    </>
  );
}
