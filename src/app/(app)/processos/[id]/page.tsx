import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { formatCaseNumber } from '@/lib/case-number';
import { PORTFOLIO_LABEL, PROGNOSIS_CLS, PROGNOSIS_LABEL, dateBr, dateTimeBr, money, moneyInput, publishedBr } from '@/lib/format';
import { caseHistory, getCase } from '@/server/cases';
import { laborClaimIds } from '@/server/case-details';
import { getLookups } from '@/server/lookups';
import { listUsers } from '@/server/users';
import { ActionForm } from '@/components/action-form';
import { todayInSaoPaulo, urgency } from '@/lib/deadlines';
import { addEntryAction, deleteEntryAction } from './finance-actions';
import { FINANCIAL_KINDS, KIND_LABEL, listEntries, totalPaid } from '@/server/financial';
import { getHolidaySet, listTasks, openTasksOfCase } from '@/server/tasks';
import { listCaseMovements } from '@/server/movements';
import { TaskForm } from '../../tarefas/task-form';
import { RiskFields } from './risk-fields';
import { LookupField } from '@/components/lookup-field';
import { needsNegativeReason } from '@/lib/negative-reason';
import { ObjetoFields } from './objeto-fields';
import { isReservationCode } from '@/lib/rental-code';
import { FOCO_PARTY } from '@/lib/foco-party';
import { getRiskFormula } from '@/server/risk';
import { monthsSince, riskCategoryOf } from '@/lib/risk';
import { StoreSelect } from '@/components/store-select';
import { ConfirmButton } from '@/components/confirm-button';
import {
  addPartyAction, addRentalAction, updateCivilAction, updatePartyAction, updateProconAction, closeCaseAction, deleteCaseAction, monitoringAction, removePartyAction,
  removeRentalAction, reopenCaseAction, reviewRiskAction, rootCauseAction, updateCaseAction, updateLaborAction,
} from '../actions';

const Item = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><div className="label">{label}</div><div className="text-sm font-bold">{children || '—'}</div></div>
);

export default async function FichaPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const session = await requireUser();
  const { id } = await params;
  const { tab = 'resumo' } = await searchParams;
  const data = await getCase(id);
  if (!data) notFound();
  const { case: c, civil, labor, procon, parties, risk, rentals } = data;

  const [lk, users] = await Promise.all([
    getLookups(['system', 'court_type', 'subject', 'claim', 'closing_reason', 'rental_type', 'reservation_origin', 'status', 'lay_judge', 'job_role', 'dismissal_type', 'labor_claim', 'receiver', 'store'], { includeInactive: true }),
    listUsers(),
  ]);
  const laborClaims = labor ? await laborClaimIds(id) : [];
  const label = (type: keyof typeof lk, lid?: string | null) => lk[type].find((x) => x.id === lid)?.label ?? null;
  const canWrite = session.user.role !== 'viewer';
  const isAdmin = session.user.role === 'admin';
  const plaintiff = parties.find((p) => p.role === 'plaintiff')?.name;
  const semReu = !parties.some((p) => p.role === 'defendant'); // sem réu cadastrado: o formulário já vem com a Foco
  const closed = !!c.closedAt;
  const history = tab === 'historico' ? await caseHistory(id) : [];
  const [caseTasks, entries, openTasks, holidays, taskTypes, caseMovements] = await Promise.all([
    listTasks({ caseId: id, userId: session.user.id, view: 'all' }),
    listEntries(id),
    openTasksOfCase(id),
    getHolidaySet(),
    getLookups(['task_type']),
    listCaseMovements(id),
  ]);
  const today = todayInSaoPaulo();
  const formula = await getRiskFormula();
  const category = riskCategoryOf(formula, { portfolio: c.portfolio, courtTypeLabel: label('court_type', c.courtTypeId), months: monthsSince(c.receivedAt ?? c.citedAt, today) });
  const autoPct = formula.enabled && category ? formula.pct[category] : null;
  const owners = users.filter((u) => u.role !== 'viewer' && u.active !== false).map((u) => ({ id: u.id, label: u.name }));

  return (
    <>
      <header className="card flex flex-wrap justify-between gap-4 p-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            <span className="badge b-gray">{PORTFOLIO_LABEL[c.portfolio]}</span>
            <span className={`badge ${closed ? 'b-gray' : 'b-teal'}`}>{closed ? 'Encerrado' : 'Em andamento'}</span>
            {risk?.prognosis && <span className={`badge ${PROGNOSIS_CLS[risk.prognosis]}`}>Prognóstico {PROGNOSIS_LABEL[risk.prognosis].toLowerCase()}</span>}
            {label('system', c.systemId) && <span className="badge b-gray">{label('system', c.systemId)}</span>}
          </div>
          <h1 className="text-[26px] font-extrabold">{formatCaseNumber(c.number)}</h1>
          <p className="text-[15px] text-soft">{[plaintiff && `${plaintiff} x Foco`, c.court].filter(Boolean).join(' · ') || 'Sem partes cadastradas'}</p>
          <p className="text-[13px] text-text-muted">
            Responsável: {data.ownerName ?? '—'} · Recebido em {dateBr(c.receivedAt)} · Origem: {c.source}
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-start gap-2">
            <form action={monitoringAction}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="on" value={String(!c.monitoring)} />
              <ConfirmButton className="btn-secondary" aria-pressed={c.monitoring} title={c.monitoring ? 'Desligar o monitoramento?' : 'Ligar o monitoramento?'} message={c.monitoring ? 'O FocoJur deixa de buscar publicações deste processo.' : 'O FocoJur passa a buscar publicações deste processo.'} confirmLabel={c.monitoring ? 'Desligar' : 'Ligar'}>
                Monitoramento {c.monitoring ? 'ativo' : 'desligado'}
              </ConfirmButton>
            </form>
            {closed && (
              <form action={reopenCaseAction}>
                <input type="hidden" name="id" value={c.id} />
                <ConfirmButton className="btn-secondary" title="Reabrir este processo?" message="Ele volta para a carteira ativa." confirmLabel="Reabrir">Reabrir</ConfirmButton>
              </form>
            )}
            {isAdmin && (
              <form action={deleteCaseAction}>
                <input type="hidden" name="id" value={c.id} />
                <ConfirmButton className="btn-ghost" title="Excluir este processo?" message="Isso apaga o processo e o que está ligado a ele. Não dá para desfazer." confirmLabel="Excluir">Excluir</ConfirmButton>
              </form>
            )}
          </div>
        )}
      </header>
      {c.source === 'djen_term' && !c.ownerId && (
        <p role="note" className="rounded-control bg-ai-bg px-4 py-3 text-sm leading-normal text-soft">
          <strong className="text-ai">Processo criado automaticamente pelo DJEN.</strong> Veio de uma publicação de processo que já andava, com cadastro mínimo (número, tribunal e vara).
          Complete os dados quando puder: responsável, objeto, prognóstico e valores. As publicações que chegarem daqui para frente aparecem em Publicações.
          {c.details?.startsWith('Conferir parte') && <span className="mt-1.5 block font-bold text-warn">{c.details}.</span>}
        </p>
      )}

      <nav role="tablist" aria-label="Seções do processo" className="flex flex-wrap gap-1 border-b border-border">
        {[['resumo', 'Resumo'], ['andamentos', `Andamentos (${caseMovements.length})`], ['tarefas', `Tarefas (${caseTasks.length})`], ['financeiro', 'Financeiro'], ['historico', 'Histórico']].map(([k, l]) => (
          <Link
            key={k} href={`/processos/${id}?tab=${k}`} role="tab" aria-selected={tab === k}
            className={`min-h-11 border-b-[3px] px-4 pt-3 text-[15px] font-extrabold no-underline ${tab === k ? 'border-primary text-text' : 'border-transparent text-text-muted'}`}
          >{l}</Link>
        ))}
      </nav>

      {tab === 'andamentos' ? (
        <section className="card flex flex-col gap-3 p-5" aria-label="Andamentos do processo">
          <div className="flex flex-col gap-1">
            <h2 className="text-[17px] font-extrabold">Andamentos</h2>
            <p className="text-[13px] text-text-muted">Publicações e movimentações deste processo, da mais recente para a mais antiga. Os pendentes são tratados na tela Andamentos.</p>
          </div>
          {caseMovements.length === 0 && <p className="text-sm text-text-muted">Nenhum andamento capturado para este processo ainda.</p>}
          {caseMovements.map((m) => {
            const st = { pending: ['Pendente de decisão', 'b-red'], linked: ['Lido', 'b-gray'], task_created: ['Tarefa criada', 'b-teal'], discarded: ['Descartado', 'b-gray'] }[m.status];
            return (
              <article key={m.id} className="flex flex-col gap-2 rounded-xl border border-border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm">{m.title ?? 'Andamento'}</strong>
                    <span className="badge b-gray">{{ djen: 'DJEN', domicilio: 'Domicílio', datajud: 'DataJud', portal: 'Portal', projuris: 'Projuris' }[m.source]}</span>
                    <span className={`badge ${st[1]}`}>{st[0]}</span>
                  </div>
                  <span className="text-xs text-text-muted">{publishedBr(m.occurredAt)}</span>
                </div>
                {m.aiSummary && <p className="text-sm leading-normal"><span className="text-xs font-extrabold text-ai">Resumo da IA · </span>{m.aiSummary}</p>}
                <details className="rounded-control bg-bg px-3 py-2">
                  <summary className="cursor-pointer text-[13px] font-bold text-soft">Texto original</summary>
                  <p className="mt-1.5 max-h-60 overflow-auto whitespace-pre-line text-[13px] leading-normal text-soft">{m.rawText}</p>
                </details>
                <div className="text-xs text-text-muted">
                  {m.status === 'task_created' && m.taskId && <>Tarefa: <Link className="font-bold" href={`/tarefas/${m.taskId}`}>{m.taskTitle}</Link>{m.taskDue ? ` · prazo ${dateBr(m.taskDue)}` : ''}{m.readerName ? ` · por ${m.readerName}` : ''}</>}
                  {m.status === 'linked' && <>Marcado como lido{m.readerName ? ` por ${m.readerName}` : ''}{m.readAt ? ` em ${dateTimeBr(m.readAt)}` : ''}</>}
                  {m.status === 'discarded' && <>Descartado{m.discardReason ? `: ${m.discardReason}` : ''}{m.readerName ? ` · por ${m.readerName}` : ''}</>}
                  {m.status === 'pending' && <Link className="font-bold" href="/publicacoes">Tratar em Publicações</Link>}
                </div>
              </article>
            );
          })}
        </section>
      ) : tab === 'tarefas' ? (
        <div className="flex flex-col gap-4">
          <section className="card pt-2" aria-label="Tarefas do processo">
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Tarefa</th><th>Tipo</th><th>Prazo</th><th>Responsável</th><th>Revisor</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {caseTasks.length === 0 && <tr><td colSpan={7} className="text-text-muted">Nenhuma tarefa neste processo.</td></tr>}
                  {caseTasks.map((t) => {
                    const u = urgency(t.dueDate, today, holidays);
                    return (
                      <tr key={t.id}>
                        <td className="font-bold">{t.title}</td>
                        <td>{t.typeLabel ?? 'Geral'}</td>
                        <td><span className={`badge ${u === 'late' || u === 'today' ? 'b-red' : u === 'soon' ? 'b-yel' : 'b-gray'}`}>{dateBr(t.dueDate)}</span></td>
                        <td>{t.assignees.length ? t.assignees.map((a) => a.name).join(', ') : '—'}</td>
                        <td>{t.reviewerName ?? '—'}</td>
                        <td>{{ todo: 'A fazer', doing: 'Em andamento', review: 'Aguardando revisão', done: 'Concluída' }[t.status as 'todo'] ?? t.status}</td>
                        <td className="text-right">{canWrite && <Link className="font-bold" href={`/tarefas/${t.id}`}>Editar</Link>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          {canWrite && (
            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-extrabold">Nova tarefa neste processo</summary>
              <TaskForm caseId={id} types={taskTypes.task_type.map((t) => ({ id: t.id, label: t.label }))} owners={owners} />
            </details>
          )}
        </div>
      ) : tab === 'financeiro' ? (
        <section className="card flex flex-col gap-3 p-5" aria-label="Financeiro do processo">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-extrabold">Lançamentos</h2>
            <div className="text-sm">Total pago: <strong className="text-lg">{money(totalPaid(entries))}</strong></div>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Pago em</th><th>Tipo</th><th>Observação</th><th>Ticket SENS</th><th className="text-right">Valor</th><th></th></tr></thead>
              <tbody>
                {entries.length === 0 && <tr><td colSpan={6} className="text-text-muted">Nenhum lançamento ainda. Custas, acordos, condenações, honorários e correspondentes aparecem aqui.</td></tr>}
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.paidAt ? dateBr(e.paidAt) : <span className="badge b-yel">Não pago</span>}</td>
                    <td className="font-bold">{KIND_LABEL[e.kind]}</td>
                    <td>{e.notes ?? '—'}</td>
                    <td>{e.sensTicket ?? '—'}</td>
                    <td className="whitespace-nowrap text-right tabular-nums">{money(e.amount)}</td>
                    <td className="text-right">
                      {isAdmin && (
                        <form action={deleteEntryAction}>
                          <input type="hidden" name="id" value={c.id} /><input type="hidden" name="entryId" value={e.id} />
                          <ConfirmButton className="btn-ghost" title="Excluir este lançamento?" message="Não dá para desfazer." confirmLabel="Excluir">Excluir</ConfirmButton>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canWrite && (
            <details className="rounded-control bg-bg p-3">
              <summary className="cursor-pointer text-sm font-extrabold">Novo lançamento</summary>
              <ActionForm action={addEntryAction} submitLabel="Registrar lançamento" className="mt-3 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="flex flex-col gap-1"><span className="label">Tipo</span>
                  <select className="input" name="kind" defaultValue="settlement">{FINANCIAL_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                <label className="flex flex-col gap-1"><span className="label">Valor (R$)</span><input className="input" name="amount" inputMode="decimal" required placeholder="2.000,00" /></label>
                <label className="flex flex-col gap-1"><span className="label">Data do pagamento</span><input className="input" type="date" name="paidAt" /></label>
                <label className="flex flex-col gap-1"><span className="label">Ticket SENS</span><input className="input" name="sensTicket" /></label>
                <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">Observação</span><input className="input" name="notes" /></label>
              </ActionForm>
            </details>
          )}
        </section>
      ) : tab === 'historico' ? (
        <section className="card flex flex-col gap-2.5 p-5 text-sm" aria-label="Histórico de alterações">
          {history.length === 0 && <p className="text-text-muted">Sem registros.</p>}
          {history.map((h) => (
            <div key={h.id}>
              <strong>{dateTimeBr(h.at)} · {h.actor ?? 'Sistema'}</strong>{' '}
              {h.action === 'create' ? 'criou o processo' : h.action === 'delete' ? 'excluiu o processo' : h.entity === 'case_risk' ? 'revisou o prognóstico' : 'alterou o processo'}
              {h.action === 'update' && h.diff && h.entity === 'case' ? <span className="text-text-muted"> ({Object.keys(h.diff as object).join(', ')})</span> : null}
            </div>
          ))}
        </section>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
          <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-dados">
            <h2 id="h-dados" className="text-[17px] font-extrabold">Dados do processo</h2>
            <div className="grid grid-cols-2 gap-3">
              <Item label="Foro / esfera">{label('court_type', c.courtTypeId)}</Item>
              <Item label="Status">{label('status', c.statusId)}</Item>
              <Item label="Juiz leigo">{label('lay_judge', c.layJudgeId)}</Item>
              <Item label="UF / comarca">{[c.state, c.city].filter(Boolean).join(' · ')}</Item>
              {civil && <Item label="Pedido">{label('claim', civil.claimId)}</Item>}
              {civil && <Item label="Objeto">{label('subject', civil.subjectId)}</Item>}
              {civil && <Item label="Objeto secundário">{label('subject', civil.subjectSecondaryId)}</Item>}
              <Item label="Loja / centro de custo">{c.costCenter}</Item>
              <Item label="Citação">{dateBr(c.citedAt)}</Item>
              {closed && <Item label="Encerramento">{dateBr(c.closedAt)} · {label('closing_reason', c.closingReasonId)}</Item>}
            </div>
            {civil?.negative404Reason && (needsNegativeReason(label('subject', civil.subjectId) ?? undefined) || needsNegativeReason(label('subject', civil.subjectSecondaryId) ?? undefined)) && (
              <div><div className="label">Motivo real da negativa do 404 / No Show fake</div><p className="mt-1 text-sm leading-normal">{civil.negative404Reason}</p></div>
            )}
            {c.details && <div><div className="label">Detalhamento</div><p className="mt-1 text-sm leading-normal">{c.details}</p></div>}
            {canWrite && civil && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Editar objeto e pedido</summary>
                <ActionForm action={updateCivilAction} submitLabel="Salvar" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <ObjetoFields
                    subjects={lk.subject.filter((x) => x.active || x.id === civil.subjectId || x.id === civil.subjectSecondaryId).map((x) => ({ id: x.id, label: x.label }))}
                    claims={lk.claim.filter((x) => x.active || x.id === civil.claimId).map((x) => ({ id: x.id, label: x.label }))}
                    init={{ subjectId: civil.subjectId ?? '', subjectSecondaryId: civil.subjectSecondaryId ?? '', claimId: civil.claimId ?? '', negative404Reason: civil.negative404Reason ?? '' }}
                  />
                </ActionForm>
              </details>
            )}
            {canWrite && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Editar dados</summary>
                <ActionForm action={updateCaseAction} submitLabel="Salvar alterações" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <label className="flex flex-col gap-1"><span className="label">Responsável</span>
                    <select className="input" name="ownerId" defaultValue={c.ownerId ?? ''}><option value="">—</option>
                      {users.filter((u) => u.role !== 'viewer' && u.active !== false).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select></label>
                  <LookupField type="status" name="statusId" label="Status" noun="status" defaultId={c.statusId ?? ''} options={lk.status.filter((x) => x.active || x.id === c.statusId).map((x) => ({ id: x.id, label: x.label }))} />
                  <LookupField type="lay_judge" name="layJudgeId" label="Juiz leigo" noun="juiz leigo" defaultId={c.layJudgeId ?? ''} options={lk.lay_judge.filter((x) => x.active || x.id === c.layJudgeId).map((x) => ({ id: x.id, label: x.label }))} />
                  <label className="flex flex-col gap-1"><span className="label">Sistema</span>
                    <select className="input" name="systemId" defaultValue={c.systemId ?? ''}><option value="">—</option>{lk.system.filter((x) => x.active || x.id === c.systemId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                  <label className="flex flex-col gap-1"><span className="label">Foro / esfera</span>
                    <select className="input" name="courtTypeId" defaultValue={c.courtTypeId ?? ''}><option value="">—</option>{lk.court_type.filter((x) => x.active || x.id === c.courtTypeId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                  <label className="flex flex-col gap-1"><span className="label">Vara</span><input className="input" name="court" defaultValue={c.court ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">UF</span><input className="input" name="state" maxLength={2} defaultValue={c.state ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Cidade</span><input className="input" name="city" defaultValue={c.city ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Loja</span><StoreSelect name="costCenter" stores={lk.store} defaultValue={c.costCenter} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Recebido em</span><input className="input" type="date" name="receivedAt" defaultValue={c.receivedAt ?? ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Citação em</span><input className="input" type="date" name="citedAt" defaultValue={c.citedAt ?? ''} /></label>
                  <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">Detalhamento</span><textarea className="input min-h-20 py-2" name="details" defaultValue={c.details ?? ''} /></label>
                </ActionForm>
              </details>
            )}
          </section>

          {procon && (
            <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-procon">
              <h2 id="h-procon" className="text-[17px] font-extrabold">Dados do Procon</h2>
              <div className="grid grid-cols-2 gap-3">
                <Item label="Órgão / unidade">{procon.agency}</Item>
                <Item label="Tipo">{procon.kind === 'digital' ? 'Digital' : procon.kind === 'physical' ? 'Físico' : null}</Item>
                <Item label="Protocolo / código de acompanhamento">{procon.trackingNumber}</Item>
              </div>
              {canWrite && (
                <details className="rounded-control bg-bg p-3">
                  <summary className="cursor-pointer text-sm font-extrabold">Editar dados do Procon</summary>
                  <ActionForm action={updateProconAction} submitLabel="Salvar" className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="flex flex-col gap-1"><span className="label">Órgão / unidade</span><input className="input" name="agency" defaultValue={procon.agency ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Tipo</span>
                      <select className="input" name="kind" defaultValue={procon.kind ?? ''}><option value="">—</option><option value="digital">Digital</option><option value="physical">Físico</option></select></label>
                    <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">Protocolo / código de acompanhamento</span><input className="input" name="trackingNumber" defaultValue={procon.trackingNumber ?? ''} /></label>
                  </ActionForm>
                </details>
              )}
            </section>
          )}

          <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-risco">
            <h2 id="h-risco" className="text-[17px] font-extrabold">Risco e contingência</h2>
            <div className="grid grid-cols-2 gap-3">
              <Item label="Prognóstico">{risk?.prognosis ? PROGNOSIS_LABEL[risk.prognosis] : null}</Item>
              <Item label="Valor da causa">{money(risk?.claimValue)}</Item>
              <Item label="Risco dano material">{money(risk?.riskMaterial)}</Item>
              <Item label="Risco dano moral">{money(risk?.riskMoral)}</Item>
              <Item label="Valor de risco total"><span className="text-xl">{money(risk?.riskTotal)}</span></Item>
              <Item label="Limite de acordo">{money(risk?.settlementLimit)}</Item>
            </div>
            {risk && <p className="text-xs text-text-muted">Última revisão do prognóstico: {dateTimeBr(risk.reviewedAt)} · {data.risks.length} revisão(ões)</p>}
            {canWrite && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Revisar prognóstico</summary>
                <ActionForm action={reviewRiskAction} submitLabel="Registrar revisão" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <RiskFields
                    init={{ prognosis: risk?.prognosis ?? 'possible', claimValue: moneyInput(risk?.claimValue), riskTotal: moneyInput(risk?.riskTotal), settlementLimit: moneyInput(risk?.settlementLimit), riskMaterial: moneyInput(risk?.riskMaterial), riskMoral: moneyInput(risk?.riskMoral) }}
                    autoPct={autoPct} honorariosPct={formula.honorariosPct}
                  />
                </ActionForm>
              </details>
            )}
          </section>

          {labor && (
            <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-trab">
              <h2 id="h-trab" className="text-[17px] font-extrabold">Dados trabalhistas</h2>
              <div className="grid grid-cols-2 gap-3">
                <Item label="Função">{label('job_role', labor.jobRoleId)}</Item>
                <Item label="Tipo de demissão">{label('dismissal_type', labor.dismissalTypeId)}</Item>
                <Item label="Admissão">{labor.admissionMonth}</Item>
                <Item label="Demissão">{labor.dismissalMonth}</Item>
                <Item label="Regional">{labor.region}</Item>
                <Item label="Liderança">{labor.leadership}</Item>
                <Item label="Audiencista">{[labor.hearingLawyerName, labor.hearingLawyerPhone].filter(Boolean).join(' · ')}</Item>
                <Item label="Internalizar?">{labor.internalize === null ? null : labor.internalize ? 'Sim' : 'Não'}</Item>
                <Item label="Depósito recursal">{labor.appealDeposit === 'offset' ? 'Abatido' : labor.appealDeposit === 'refunded' ? 'Devolvido' : null}</Item>
                <Item label="Enviado ao escritório em">{dateBr(labor.sentToFirmAt)}</Item>
              </div>
              <div><div className="label">Pedidos</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{laborClaims.length === 0 ? <span className="text-sm font-bold">{labor.claims || '—'}</span> : laborClaims.map((cid) => <span key={cid} className="badge b-gray">{label('labor_claim', cid)}</span>)}</div></div>
              {canWrite && (
                <details className="rounded-control bg-bg p-3">
                  <summary className="cursor-pointer text-sm font-extrabold">Editar dados trabalhistas</summary>
                  <ActionForm action={updateLaborAction} submitLabel="Salvar" className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="flex flex-col gap-1"><span className="label">Função</span>
                      <select className="input" name="jobRoleId" defaultValue={labor.jobRoleId ?? ''}><option value="">—</option>{lk.job_role.filter((x) => x.active || x.id === labor.jobRoleId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                    <label className="flex flex-col gap-1"><span className="label">Tipo de demissão</span>
                      <select className="input" name="dismissalTypeId" defaultValue={labor.dismissalTypeId ?? ''}><option value="">—</option>{lk.dismissal_type.filter((x) => x.active || x.id === labor.dismissalTypeId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                    <label className="flex flex-col gap-1"><span className="label">Mês de admissão</span><input className="input" type="month" name="admissionMonth" defaultValue={labor.admissionMonth ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Mês de demissão</span><input className="input" type="month" name="dismissalMonth" defaultValue={labor.dismissalMonth ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Regional</span><input className="input" name="region" defaultValue={labor.region ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Liderança</span><input className="input" name="leadership" defaultValue={labor.leadership ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Audiencista (advogado)</span><input className="input" name="hearingLawyerName" defaultValue={labor.hearingLawyerName ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Telefone do audiencista</span><input className="input" name="hearingLawyerPhone" inputMode="tel" defaultValue={labor.hearingLawyerPhone ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Internalizar?</span>
                      <select className="input" name="internalize" defaultValue={labor.internalize === null ? '' : String(labor.internalize)}><option value="">Não definido</option><option value="true">Sim</option><option value="false">Não</option></select></label>
                    <label className="flex flex-col gap-1"><span className="label">Depósito recursal</span>
                      <select className="input" name="appealDeposit" defaultValue={labor.appealDeposit ?? ''}><option value="">—</option><option value="offset">Abatido</option><option value="refunded">Devolvido</option></select></label>
                    <label className="flex flex-col gap-1"><span className="label">Data de envio ao escritório</span><input className="input" type="date" name="sentToFirmAt" defaultValue={labor.sentToFirmAt ?? ''} /></label>
                    <fieldset className="flex flex-col gap-1.5 sm:col-span-2"><legend className="label">Pedidos (marque um ou mais)</legend>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {lk.labor_claim.filter((x) => x.active || laborClaims.includes(x.id)).map((x) => (
                          <label key={x.id} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" name="claimIds" value={x.id} defaultChecked={laborClaims.includes(x.id)} />{x.label}</label>
                        ))}
                      </div>
                      <span className="text-xs text-text-muted">Novos pedidos entram em Administração &gt; Listas oficiais &gt; Pedido trabalhista.</span>
                    </fieldset>
                  </ActionForm>
                </details>
              )}
            </section>
          )}

          {civil && (
            <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-ctrl">
              <h2 id="h-ctrl" className="text-[17px] font-extrabold">Controle do Jurídico</h2>
              <div className="grid grid-cols-2 gap-3">
                <Item label="Enviado ao escritório em">{dateBr(civil.sentToFirmAt)}</Item>
                <Item label="Recebedor">{label('receiver', civil.receiverId)}</Item>
                <Item label="Notificação recebida no Jurídico em">{dateBr(civil.legalNotifiedAt)}</Item>
                <Item label="Advogado da audiência">{civil.hearingLawyer}</Item>
              </div>
              {canWrite && (
                <details className="rounded-control bg-bg p-3">
                  <summary className="cursor-pointer text-sm font-extrabold">Editar controle do Jurídico</summary>
                  <ActionForm action={updateCivilAction} submitLabel="Salvar" className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="flex flex-col gap-1"><span className="label">Enviado ao escritório em</span><input className="input" type="date" name="sentToFirmAt" defaultValue={civil.sentToFirmAt ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Recebedor</span>
                      <select className="input" name="receiverId" defaultValue={civil.receiverId ?? ''}><option value="">—</option>{lk.receiver.filter((x) => x.active || x.id === civil.receiverId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                    <label className="flex flex-col gap-1"><span className="label">Notificação recebida no Jurídico em</span><input className="input" type="date" name="legalNotifiedAt" defaultValue={civil.legalNotifiedAt ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Advogado que participou da audiência</span><input className="input" name="hearingLawyer" defaultValue={civil.hearingLawyer ?? ''} /></label>
                  </ActionForm>
                </details>
              )}
            </section>
          )}

          <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-contrato">
            <h2 id="h-contrato" className="text-[17px] font-extrabold">Contrato e locação</h2>
            {civil && (
              <div className="grid grid-cols-2 gap-3">
                <Item label="Origem da reserva">{label('reservation_origin', civil.reservationOriginId)}</Item>
                <Item label="Contrato foi assinado?">{civil.contractSigned === null ? null : civil.contractSigned ? 'Sim' : 'Não'}</Item>
              </div>
            )}
            {canWrite && civil && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Editar origem da reserva e assinatura</summary>
                <ActionForm action={updateCivilAction} submitLabel="Salvar" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <label className="flex flex-col gap-1"><span className="label">Origem da reserva</span>
                    <select className="input" name="reservationOriginId" defaultValue={civil.reservationOriginId ?? ''}><option value="">—</option>{lk.reservation_origin.filter((x) => x.active || x.id === civil.reservationOriginId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                  <label className="flex flex-col gap-1"><span className="label">Contrato foi assinado?</span>
                    <select className="input" name="contractSigned" defaultValue={civil.contractSigned === null ? '' : String(civil.contractSigned)}><option value="">Não informado</option><option value="true">Sim</option><option value="false">Não</option></select></label>
                </ActionForm>
              </details>
            )}
            {rentals.length === 0 ? <p className="text-sm text-text-muted">Nenhum contrato ou reserva vinculado.</p> : rentals.map((r) => (
              <div key={r.id} className="grid grid-cols-2 gap-3">
                <Item label={isReservationCode(r.contractCode) ? 'Reserva' : 'Contrato'}>{r.contractCode} {isReservationCode(r.contractCode) ? null : r.validatedAt ? <span className="badge b-teal">validado</span> : <span className="badge b-yel">não validado</span>}</Item>
                <Item label="Loja">{r.store}</Item>
                <Item label="Veículo">{[r.vehicleModel, r.plate].filter(Boolean).join(' · ')}</Item>
                <Item label="Tipo de locação">{r.rentalType}</Item>
                {canWrite && (
                  <form action={removeRentalAction} className="col-span-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="rentalId" value={r.id} />
                    <ConfirmButton className="btn-ghost -ml-2.5" title="Remover o vínculo com a locação?" message="O processo deixa de aparecer ligado a este contrato." confirmLabel="Remover">Remover vínculo</ConfirmButton>
                  </form>
                )}
              </div>
            ))}
            {canWrite && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Vincular contrato ou reserva</summary>
                <ActionForm action={addRentalAction} submitLabel="Vincular" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <label className="flex flex-col gap-1"><span className="label">Contrato ou reserva</span><input className="input" name="contractCode" placeholder="POA004871-26 ou R0040623-26" required /></label>
                  <label className="flex flex-col gap-1"><span className="label">Loja</span><StoreSelect name="store" stores={lk.store} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Placa</span><input className="input" name="plate" /></label>
                  <label className="flex flex-col gap-1"><span className="label">Modelo</span><input className="input" name="vehicleModel" /></label>
                  <label className="flex flex-col gap-1"><span className="label">Tipo de locação</span>
                    <select className="input" name="rentalType" defaultValue=""><option value="">—</option>{lk.rental_type.filter((x) => x.active).map((x) => <option key={x.id} value={x.label}>{x.label}</option>)}</select></label>
                </ActionForm>
              </details>
            )}
            <p className="text-xs text-text-muted">A validação automática depende do sistema de locação (etapa 1b).</p>
          </section>

          <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-partes">
            <h2 id="h-partes" className="text-[17px] font-extrabold">Partes</h2>
            {parties.length === 0 && <p className="text-sm text-text-muted">Nenhuma parte cadastrada.</p>}
            {parties.map((p) => (
              <div key={p.id} className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <div className="font-bold">{p.name}</div>
                  <div className="text-xs text-text-muted">
                    {{ plaintiff: 'Demandante', defendant: 'Réu', other_defendant: 'Outro réu' }[p.role]}
                    {p.document ? ` · ${p.document}` : ''}{p.lawyerName ? ` · Adv.: ${p.lawyerName}` : ''}
                  </div>
                </div>
                {canWrite && (
                  <form action={removePartyAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="partyId" value={p.id} />
                    <ConfirmButton className="btn-ghost" title="Remover esta parte?" message="Ela sai da lista de partes do processo." confirmLabel="Remover">Remover</ConfirmButton>
                  </form>
                )}
              </div>
              {canWrite && (
                <details className="rounded-control bg-bg p-3">
                  <summary className="cursor-pointer text-xs font-extrabold">Editar esta parte</summary>
                  <ActionForm action={updatePartyAction} submitLabel="Salvar parte" className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="partyId" value={p.id} />
                    <label className="flex flex-col gap-1"><span className="label">Polo</span>
                      <select className="input" name="role" defaultValue={p.role}><option value="plaintiff">Demandante</option><option value="defendant">Réu</option><option value="other_defendant">Outro réu</option></select></label>
                    <label className="flex flex-col gap-1"><span className="label">Nome</span><input className="input" name="name" defaultValue={p.name} required /></label>
                    <label className="flex flex-col gap-1"><span className="label">CPF/CNPJ</span><input className="input" name="document" defaultValue={p.document ?? ''} /></label>
                    <label className="flex flex-col gap-1"><span className="label">Advogado</span><input className="input" name="lawyerName" defaultValue={p.lawyerName ?? ''} /></label>
                  </ActionForm>
                </details>
              )}
              </div>
            ))}
            {canWrite && (
              <details className="rounded-control bg-bg p-3">
                <summary className="cursor-pointer text-sm font-extrabold">Adicionar parte</summary>
                <ActionForm action={addPartyAction} submitLabel="Adicionar" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <label className="flex flex-col gap-1"><span className="label">Polo</span>
                    <select className="input" name="role" defaultValue={semReu ? 'defendant' : 'plaintiff'}><option value="plaintiff">Demandante</option><option value="defendant">Réu</option><option value="other_defendant">Outro réu</option></select></label>
                  <label className="flex flex-col gap-1"><span className="label">Nome</span><input className="input" name="name" defaultValue={semReu ? FOCO_PARTY.name : ''} required /></label>
                  <label className="flex flex-col gap-1"><span className="label">CPF/CNPJ</span><input className="input" name="document" defaultValue={semReu ? FOCO_PARTY.document : ''} /></label>
                  <label className="flex flex-col gap-1"><span className="label">Advogado</span><input className="input" name="lawyerName" /></label>
                </ActionForm>
              </details>
            )}
          </section>

          {civil && (
            <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-causa">
              <h2 id="h-causa" className="text-[17px] font-extrabold">Causa raiz</h2>
              <div className="grid grid-cols-2 gap-3">
                <Item label="Era evitável pela Foco?">{civil.avoidable === null ? 'Não analisado' : civil.avoidable ? 'Sim' : 'Não'}</Item>
                <Item label="Área de origem">{civil.rootCauseArea}</Item>
              </div>
              <div><div className="label">Erro cometido e solução</div><p className="mt-1 text-sm leading-normal">{civil.rootCause || '—'}</p></div>
              {canWrite && (
                <details className="rounded-control bg-bg p-3">
                  <summary className="cursor-pointer text-sm font-extrabold">Editar causa raiz</summary>
                  <ActionForm action={rootCauseAction} submitLabel="Salvar causa raiz" className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="flex flex-col gap-1"><span className="label">Era evitável pela Foco?</span>
                      <select className="input" name="avoidable" defaultValue={civil.avoidable === null ? '' : String(civil.avoidable)}>
                        <option value="">Não analisado</option><option value="true">Sim</option><option value="false">Não</option>
                      </select></label>
                    <label className="flex flex-col gap-1"><span className="label">Área de origem</span><input className="input" name="rootCauseArea" defaultValue={civil.rootCauseArea ?? ''} /></label>
                    <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">Erro cometido e solução</span><textarea className="input min-h-20 py-2" name="rootCause" defaultValue={civil.rootCause ?? ''} /></label>
                  </ActionForm>
                </details>
              )}
            </section>
          )}

          {canWrite && !closed && (
            <section className="card flex flex-col gap-3 p-5" aria-labelledby="h-enc">
              <h2 id="h-enc" className="text-[17px] font-extrabold">Encerrar processo</h2>
              <ActionForm action={closeCaseAction} submitLabel="Encerrar" confirm={{ title: 'Encerrar este processo?', message: 'Ele sai da carteira ativa. Dá para reabrir depois.', confirmLabel: 'Encerrar' }} variant="btn-secondary" className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="flex flex-col gap-1"><span className="label">Motivo de encerramento</span>
                  <select className="input" name="closingReasonId" required defaultValue=""><option value="" disabled>Selecione</option>{lk.closing_reason.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                <label className="flex flex-col gap-1"><span className="label">Data</span><input className="input" type="date" name="closedAt" required /></label>
                {openTasks.length > 0 && (
                  <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">{openTasks.length} tarefa(s) aberta(s) neste processo</span>
                    <select className="input" name="openTasks" required defaultValue=""><option value="" disabled>Escolha o que fazer</option><option value="cancel">Cancelar as tarefas abertas</option><option value="keep">Manter as tarefas abertas</option></select></label>
                )}
              </ActionForm>
            </section>
          )}
        </div>
      )}
    </>
  );
}
