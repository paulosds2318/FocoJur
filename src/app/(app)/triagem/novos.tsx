import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { INBOX_PF, INBOX_SIT, INBOX_SRC, InboxItemInfo } from '@/components/inbox-item-info';
import { AssigneePicker } from '@/components/assignee-picker';
import { BatchAiBar } from '@/components/batch-ai-bar';
import { Pager } from '@/components/pager';
import { SelectAll } from '@/components/select-all';
import { AI_BATCH_MAX } from '@/server/inbox-ai';
import { StoreSelect } from '@/components/store-select';
import { SelectHint } from '@/components/select-hint';
import { formatCaseNumber } from '@/lib/case-number';
import { dateBr, dateTimeBr } from '@/lib/format';
import { norm } from '@/lib/migration/spreadsheet';
import { getInboxItem, listInbox, ownersForReview, type Parsed } from '@/server/inbox';
import type { ParsedWithAi } from '@/server/inbox-ai';
import { getLookups } from '@/server/lookups';
import { djenLookupAction } from '../portal-actions';
import { confirmAction, decideSuggestionsAction, deleteSuggestionAction, discardAction, duplicateAction, followUpAction, importAction, manualNumberAction, suggestAction, suggestBatchAction } from '../caixa-entrada/actions';
import { todayInSaoPaulo } from '@/lib/deadlines';
import { ConfirmButton } from '@/components/confirm-button';

const OPEN = ['new', 'in_review', 'possible_duplicate'];

/** Processos novos (que ainda não existem no FocoJur): é aqui que a advogada classifica, confirma, marca duplicado ou descarta. */
export async function NovosProcessos({ itemId, page, canWrite, userId, href }: {
  itemId: string; page: number; canWrite: boolean; userId: string; href: (o: { item?: string; np?: string }) => string;
}) {
  const [data, lk, owners, selRaw] = await Promise.all([
    listInbox('all', { page }), getLookups(['system', 'subject', 'claim', 'court_type', 'task_type', 'store', 'job_role', 'dismissal_type']), ownersForReview(), itemId ? getInboxItem(itemId) : null,
  ]);
  const sel = selRaw && OPEN.includes(selRaw.status) ? selRaw : null;
  const today = todayInSaoPaulo();
  const p = (sel?.parsed ?? {}) as ParsedWithAi;
  const byLabel = (rows: { id: string; label: string }[], label?: string) => rows.find((r) => label && norm(r.label) === norm(label))?.id ?? '';

  if (data.total === 0 && !canWrite) return null;
  return (
    <section className="flex flex-col gap-3" aria-label="Processos novos">
      <h2 className="text-base font-extrabold text-soft">Processos novos para cadastrar <span className="font-semibold text-text-muted">· {data.total}</span></h2>

      {canWrite && (
        <div className="grid gap-3 md:grid-cols-2">
          <details className="card p-4"><summary className="cursor-pointer text-sm font-extrabold">Importar do Projuris (Excel/CSV)</summary>
            <ActionForm action={importAction} submitLabel="Importar" pendingLabel="Importando…" className="mt-3 flex flex-col gap-3">
              <input className="input py-1.5" type="file" name="file" accept=".xlsx,.csv" required />
              <p className="text-xs text-text-muted">Precisa de uma coluna com o número do processo. Mostra novos, duplicados e erros por linha.</p>
            </ActionForm></details>
          <details className="card p-4"><summary className="cursor-pointer text-sm font-extrabold">Cadastrar pelo número</summary>
            <ActionForm action={manualNumberAction} submitLabel="Adicionar" className="mt-3 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1"><span className="label">Número do processo</span><input className="input w-72" name="number" required placeholder="0000000-00.0000.0.00.0000" /></label>
            </ActionForm></details>
        </div>
      )}

      {data.total === 0 && <p className="card p-4 text-sm text-text-muted">Nenhum processo novo esperando classificação.</p>}

      {data.total > 0 && (
        <div className="flex flex-wrap items-start gap-5">
          <div className="card min-w-0 flex-[3_1_520px] p-2 pb-0">
            {canWrite && data.rows.length > 1 && <div className="px-3 pb-2 pt-1"><SelectAll name="ids" form="ia-lote" label="Marcar todos desta página (para analisar em massa com a IA)" /></div>}
            <div className="overflow-x-auto"><table className="tbl">
              <thead><tr>{canWrite && <th className="w-8"><span className="sr-only">Marcar</span></th>}<th>Recebido</th><th>Fonte</th><th>Processo</th><th>Carteira</th><th>Situação</th><th>Acompanhar</th></tr></thead>
              <tbody>
                {data.rows.map((i) => {
                  const ip = (i.parsed ?? {}) as Parsed;
                  return (
                    <tr key={i.id} className={sel?.id === i.id ? 'bg-selected' : ''}>
                      {canWrite && <td><input type="checkbox" name="ids" value={i.id} form="ia-lote" className="size-[18px] accent-primary" aria-label={`Marcar ${formatCaseNumber(i.caseNumber ?? '')}`} /></td>}
                      <td className="whitespace-nowrap">{dateTimeBr(i.capturedAt)}</td>
                      <td><span className={`badge ${INBOX_SRC[i.source].cls}`}>{INBOX_SRC[i.source].label}</span></td>
                      <td><Link className="font-extrabold" href={href({ item: i.id })}>{formatCaseNumber(i.caseNumber ?? '')}</Link><div className="text-xs text-text-muted">{ip.plaintiff ? `${ip.plaintiff} x Foco` : '—'}</div></td>
                      <td>{ip.portfolio ? INBOX_PF[ip.portfolio] : '—'}</td>
                      <td><span className={`badge ${INBOX_SIT[i.status].cls}`}>{INBOX_SIT[i.status].label}</span></td>
                      <td className="whitespace-nowrap text-xs">{i.followUpNext ? <span className={`badge ${i.followUpNext <= today ? 'b-red' : 'b-gray'}`}>{i.followUpNext <= today ? 'Hoje' : dateBr(i.followUpNext)} · {i.followUpEvery === 'weekly' ? 'semanal' : 'quinzenal'}</span> : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
            <Pager page={data.page} size={data.pageSize} total={data.total} href={(n) => href({ np: String(n) })} label="processos novos" />
            {canWrite && <BatchAiBar name="ids" form="ia-lote" action={suggestBatchAction} max={AI_BATCH_MAX} />}
          </div>

          {sel && (
            <aside className="card flex min-w-0 flex-[2_1_380px] flex-col gap-4 p-5" aria-labelledby="t-rev">
              <InboxItemInfo
                item={sel}
                aiActions={canWrite && (p.ai?.decision === 'rejected' ? (
                  <div className="flex flex-wrap gap-2">
                    <ActionForm action={suggestAction} submitLabel="Pedir nova sugestão" variant="btn-secondary" pendingLabel="Consultando a IA…" className="flex">
                      <input type="hidden" name="itemId" value={sel.id} />
                    </ActionForm>
                    <form action={deleteSuggestionAction}><input type="hidden" name="itemId" value={sel.id} /><ConfirmButton className="btn-ghost" title="Excluir a sugestão da IA?" message="Você poderá pedir outra depois." confirmLabel="Excluir">Excluir sugestão</ConfirmButton></form>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={decideSuggestionsAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="accept" value="true" /><ConfirmButton className="btn-secondary" title="Aceitar as sugestões da IA?" message="Os campos sugeridos são preenchidos no cadastro." confirmLabel="Aceitar">Aceitar sugestões</ConfirmButton></form>
                    <form action={decideSuggestionsAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="accept" value="false" /><ConfirmButton className="btn-ghost" title="Recusar as sugestões da IA?" message="Nenhum campo será preenchido por elas." confirmLabel="Recusar">Recusar</ConfirmButton></form>
                    <ActionForm action={suggestAction} submitLabel="Refazer análise" variant="btn-ghost" pendingLabel="Consultando a IA…" className="flex">
                      <input type="hidden" name="itemId" value={sel.id} />
                    </ActionForm>
                  </div>
                ))}
              >
                {canWrite && (
                  <div className="flex flex-col gap-1.5">
                    <ActionForm action={djenLookupAction} submitLabel="Buscar publicações no DJEN" variant="btn-secondary" pendingLabel="Consultando o DJEN…" className="flex">
                      <input type="hidden" name="number" value={sel.caseNumber ?? ''} />
                    </ActionForm>
                    <p className="text-xs text-text-muted">Procura no Diário (DJEN) as publicações deste processo dos últimos 90 dias e junta ao item as que ainda não estavam nele. Completa só vara e UF vazias; o que você digitou não é alterado.</p>
                  </div>
                )}
              </InboxItemInfo>
              {canWrite && !p.ai && (
                <ActionForm action={suggestAction} submitLabel="Pedir sugestões da IA" variant="btn-secondary" pendingLabel="Consultando a IA…" className="flex">
                  <input type="hidden" name="itemId" value={sel.id} />
                </ActionForm>
              )}
              {canWrite && (
                <div className="flex flex-col gap-2 border-b border-surface-3 pb-3">
                  <div className="text-xs font-extrabold text-text-muted">Acompanhamento (sempre em dia útil)</div>
                  {sel.followUpNext && (
                    <p className="text-sm">Próximo acompanhamento: <strong>{dateBr(sel.followUpNext)}</strong> · {sel.followUpEvery === 'weekly' ? 'semanal' : 'quinzenal'}{sel.followUpNext <= today ? <span className="badge b-red ml-2">chegou a hora</span> : null}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <form action={followUpAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="every" value="weekly" /><button className={sel.followUpEvery === 'weekly' ? 'btn' : 'btn-secondary'} type="submit">Semanal</button></form>
                    <form action={followUpAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="every" value="biweekly" /><button className={sel.followUpEvery === 'biweekly' ? 'btn' : 'btn-secondary'} type="submit">Quinzenal</button></form>
                    {sel.followUpEvery && <form action={followUpAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="every" value="done" /><ConfirmButton className="btn-secondary" title="Marcar como acompanhado?" message="O lembrete deste item é reiniciado." confirmLabel="Confirmar">Já acompanhei</ConfirmButton></form>}
                    {sel.followUpEvery && <form action={followUpAction}><input type="hidden" name="itemId" value={sel.id} /><input type="hidden" name="every" value="" /><ConfirmButton className="btn-ghost" title="Parar o acompanhamento?" message="Você deixa de receber lembretes deste item." confirmLabel="Parar">Parar</ConfirmButton></form>}
                  </div>
                </div>
              )}
              {canWrite && (
                <ActionForm key={`${sel.id}-${sel.updatedAt.getTime()}`} action={confirmAction} submitLabel="Confirmar e criar processo" confirm={{ title: 'Criar o processo?', message: 'O processo é cadastrado e o item sai de Distribuições.', confirmLabel: 'Criar processo' }} className="grid grid-cols-2 gap-3" pendingLabel="Criando…">
                  <input type="hidden" name="itemId" value={sel.id} />
                  <label className="flex flex-col gap-1"><span className="label">Carteira</span>
                    <select className="input" name="portfolio" defaultValue={p.portfolio ?? 'civil'}><option value="civil">Cível</option><option value="labor">Trabalhista</option><option value="procon">Procon</option></select></label>
                  <SelectHint name="systemId" label="Sistema" options={lk.system} defaultValue={byLabel(lk.system, p.system)} />
                  <label className="col-span-2 flex flex-col gap-1"><span className="label">Foro / esfera</span>
                    <select className="input" name="courtTypeId" defaultValue=""><option value="">—</option>{lk.court_type.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
                  <label className="col-span-2 flex flex-col gap-1"><span className="label">Vara</span><input className="input" name="court" defaultValue={p.court ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">UF</span><input className="input" name="state" maxLength={2} defaultValue={p.state ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Cidade</span><input className="input" name="city" defaultValue={p.city ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Demandante</span><input className="input" name="plaintiff" defaultValue={p.plaintiff ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Valor da causa (R$)</span><input className="input" name="claimValue" inputMode="decimal" defaultValue={p.claimValue?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) ?? ''} /></label>
                  <SelectHint name="subjectId" label="Objeto" options={lk.subject} defaultValue={byLabel(lk.subject, p.subject)} />
                  <SelectHint name="claimId" label="Pedido" options={lk.claim} defaultValue={byLabel(lk.claim, p.claim)} />
                  <label className="flex flex-col gap-1"><span className="label">Prognóstico</span>
                    <select className="input" name="prognosis" defaultValue={['probable', 'possible', 'remote'].includes(p.prognosis ?? '') ? p.prognosis : ''}><option value="">—</option><option value="probable">Provável</option><option value="possible">Possível</option><option value="remote">Remoto</option></select></label>
                  <label className="flex flex-col gap-1"><span className="label">Valor de risco (R$)</span><input className="input" name="riskTotal" inputMode="decimal" /></label>
                  <label className="flex flex-col gap-1"><span className="label">Responsável</span>
                    <select className="input" name="ownerId" defaultValue={userId}><option value="">—</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
                  <label className="flex flex-col gap-1"><span className="label">Contrato</span><input className="input" name="contractCode" defaultValue={p.contracts?.[0] ?? ''} placeholder="POA004871-26" /></label>
                  <label className="flex flex-col gap-1"><span className="label">Loja</span><StoreSelect name="costCenter" stores={lk.store} defaultValue={p.costCenter} /></label>
                  <SelectHint name="jobRoleId" label="Função (só trabalhista)" options={lk.job_role} defaultValue={byLabel(lk.job_role, p.jobRole)} />
                  <SelectHint name="dismissalTypeId" label="Tipo de desligamento (só trabalhista)" options={lk.dismissal_type} defaultValue={byLabel(lk.dismissal_type, p.dismissalType)} />
                  <input type="hidden" name="admissionMonth" value={p.admissionMonth ?? ''} />
                  <input type="hidden" name="dismissalMonth" value={p.dismissalMonth ?? ''} />
                  <fieldset className="col-span-2 grid grid-cols-2 gap-3 rounded-control bg-bg p-3">
                    <legend className="label px-1">Já criar uma tarefa com prazo (opcional)</legend>
                    <label className="col-span-2 flex flex-col gap-1"><span className="label">Título</span><input className="input" name="taskTitle" placeholder="Ex.: Contestação" /></label>
                    <div className="col-span-2"><SelectHint name="taskTypeId" label="Tipo" options={lk.task_type} hintPrefix="Dica do tipo: " /></div>
                    <div className="col-span-2 grid"><AssigneePicker options={owners.map((o) => ({ id: o.id, label: o.name }))} name="taskAssigneeIds" /></div>
                    <label className="flex flex-col gap-1"><span className="label">Prazo limite (fatal)</span><input className="input" type="date" name="taskDue" /></label>
                    <label className="flex flex-col gap-1"><span className="label">Prazo interno (opcional)</span><input className="input" type="date" name="taskInternalDue" /><span className="text-xs text-text-muted">Em branco: calculado pelo tipo, quando o tipo tem a regra.</span></label>
                    <div className="col-span-2 flex items-end gap-2">
                      <label className="flex flex-col gap-1"><span className="label">ou calcular: dias</span><input className="input w-24" type="number" min={1} max={365} name="taskDays" placeholder="15" /></label>
                      <select className="input w-32" name="taskDayCount" defaultValue="business" aria-label="Contagem"><option value="business">úteis</option><option value="calendar">corridos</option></select>
                    </div>
                    <p className="col-span-2 text-xs text-text-muted">Os dias contam a partir de hoje, com o calendário de feriados do sistema. Se preencher os dois, vale o número de dias, que define o prazo limite. O prazo interno é a data em que a equipe quer entregar, antes do limite.</p>
                  </fieldset>
                  <label className="col-span-2 flex flex-col gap-1"><span className="label">Detalhamento</span><textarea className="input min-h-16 py-2" name="details" defaultValue={p.details ?? ''} /></label>
                </ActionForm>
              )}
              {canWrite && (
                <div className="flex flex-wrap gap-2 border-t border-surface-3 pt-3">
                  <form action={duplicateAction}><input type="hidden" name="itemId" value={sel.id} /><ConfirmButton className="btn-secondary" title="Marcar como duplicado?" message="O item sai de Distribuições." confirmLabel="Confirmar">É duplicado</ConfirmButton></form>
                  <form action={discardAction}><input type="hidden" name="itemId" value={sel.id} /><ConfirmButton className="btn-ghost" title="Descartar este item?" message="Ele sai de Distribuições e não vira processo." confirmLabel="Descartar">Descartar</ConfirmButton></form>
                </div>
              )}
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
