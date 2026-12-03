import Link from 'next/link';
import type { ReactNode } from 'react';
import { ActionForm } from '@/components/action-form';
import { ExportBar } from '@/components/export-bar';
import { BarList, ColumnChart, compactBrl, DeltaChips, fmtInt, Legend, LineChart, SegmentedBar, Stat } from '@/components/charts';
import { requireUser } from '@/lib/auth/session';
import { todayInSaoPaulo } from '@/lib/deadlines';
import { money, PROGNOSIS_LABEL } from '@/lib/format';
import {
  annualComparison, causesAccumulated, causesByYear, claimsRanking, consolidated, contingencyTable, goals, increase, monthlyAccumulated,
  monthlyFlow, paymentsByKind, storeRanking, variation, type CaseRow, type Diarias,
} from '@/lib/indicators';
import { MONTH_NAMES } from '@/lib/period';
import { getDiarias, getGoals, loadCases, loadPayments } from '@/server/indicators';
import { saveDiariasAction, saveGoalsAction } from './actions';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ABAS = [['civil', 'Cível'], ['labor', 'Trabalhista'], ['consolidado', 'Consolidado'], ['pagamentos', 'Pagamentos por tipo']] as const;

const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : String(v));
const pct = (v: number | null | undefined, digits = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(digits).replace('.', ',')}%`);
const brl = (v: number | null | undefined) => (v === null || v === undefined ? '—' : money(v));

/** Variação com sinal e cor. `goodWhenDown`: menos gasto/menos entrada é bom (verde). */
function Var({ v, kind = 'pct', goodWhenDown = true }: { v: number | null | undefined; kind?: 'pct' | 'money'; goodWhenDown?: boolean }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="text-text-muted">—</span>;
  const good = v === 0 ? null : (v < 0) === goodWhenDown;
  const text = kind === 'pct' ? pct(v) : money(v);
  return <span className={`font-bold tabular-nums ${good === null ? 'text-text-muted' : good ? 'text-ok' : 'text-danger'}`}>{v > 0 ? '+' : ''}{text}</span>;
}

function Card({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card flex min-w-0 flex-col gap-4 p-6" aria-labelledby={id}>
      <div className="border-b border-border pb-3"><h2 id={id} className="text-[17px] font-extrabold">{title}</h2>{hint && <p className="mt-1 max-w-4xl text-[13px] leading-relaxed text-text-muted">{hint}</p>}</div>
      {children}
    </section>
  );
}
const Table = ({ children }: { children: ReactNode }) => <div className="overflow-x-auto"><table className="tbl">{children}</table></div>;
const R = 'text-right tabular-nums';

function Sub({ children }: { children: ReactNode }) {
  return <h3 className="text-[13px] font-extrabold uppercase tracking-wide text-text-muted">{children}</h3>;
}

function Progress({ value, goal }: { value: number | null; goal: number }) {
  const w = Math.min(100, Math.max(0, (value ?? 0) * 100));
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-4 overflow-hidden rounded-[8px] bg-surface-3" role="img" aria-label={`${pct(value)} fechados, meta ${goal}%`}>
        <div className="h-full rounded-[8px]" style={{ width: `${w}%`, background: 'var(--color-s1)' }} />
        <div className="absolute inset-y-0 w-0.5 bg-text" style={{ left: `${goal}%` }} title={`Meta ${goal}%`} />
      </div>
      <div className="text-xs text-text-muted">{pct(value)} fechados · meta {goal}%{value !== null && <> · {value * 100 >= goal ? <span className="font-bold text-ok">meta atingida</span> : <span className="font-bold text-danger">faltam {(goal - value * 100).toFixed(1).replace('.', ',')} p.p.</span>}</>}</div>
    </div>
  );
}

function FlowBlock({ title, cases, year, today }: { title: string; cases: CaseRow[]; year: number; today: string }) {
  const f = monthlyFlow(cases, year, today);
  const max = Math.max(1, ...f.flatMap((r) => [r.ent, r.sai, r.and]));
  return (
    <Card id={`flow-${title}`} title={`Número de processos ${title}`} hint={`Remanescente = em andamento do mês anterior (janeiro = saldo de 31/12/${year - 1}). Em andamento = remanescente + entrada − saída. Meses futuros aparecem projetados, com entrada e saída 0.`}>
      <div className="grid gap-6 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <Sub>Entrada × saída por mês</Sub>
        <ColumnChart width={480} height={210} label={`Entrada e saída de processos ${title} por mês em ${year}`} categories={f.map((r) => SHORT[r.m - 1])} series={[{ name: 'Entrada', color: 's1', values: f.map((r) => r.ent) }, { name: 'Saída', color: 's2', values: f.map((r) => r.sai) }]} />
        <Legend items={[{ name: 'Entrada', color: 's1' }, { name: 'Saída', color: 's2' }]} />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <Sub>Em andamento no fim de cada mês</Sub>
        <LineChart width={480} label={`Processos ${title} em andamento por mês em ${year}`} categories={f.map((r) => SHORT[r.m - 1])} values={f.map((r) => r.and)} color="s3" height={210} projectedFrom={f.findIndex((r) => r.projected) === -1 ? undefined : f.findIndex((r) => r.projected)} />
      </div>
      </div>
      <details className="group"><summary className="cursor-pointer text-[13px] font-bold text-soft">Ver tabela dos números</summary>
      <Table>
        <thead><tr><th></th>{f.map((r) => <th key={r.m} className="text-right">{SHORT[r.m - 1]}{r.projected ? '*' : ''}</th>)}</tr></thead>
        <tbody>
          <tr><td className="font-bold">Remanescente</td>{f.map((r) => <td key={r.m} className={R}>{r.rem}</td>)}</tr>
          <tr><td className="font-bold">Entrada</td>{f.map((r) => <td key={r.m} className={R}>{r.ent}</td>)}</tr>
          <tr><td className="font-bold">Saída</td>{f.map((r) => <td key={r.m} className={R}>{r.sai}</td>)}</tr>
          <tr><td className="font-extrabold">Em andamento</td>{f.map((r) => <td key={r.m} className={`${R} font-extrabold`}>{r.and}</td>)}</tr>
        </tbody>
      </Table>
      </details>
      <p className="text-xs text-text-muted">* mês ainda não iniciado (projetado).</p>
    </Card>
  );
}

function ContingencyBlock({ cases, year, month, tipo }: { cases: CaseRow[]; year: number; month: number; tipo: string }) {
  const t = contingencyTable(cases, year, month);
  const label = (k: string) => (k === 'none' ? 'Sem prognóstico' : k === 'total' ? 'Total' : PROGNOSIS_LABEL[k as 'probable']);
  const all = [...t.lines, t.total];
  return (
    <Card id={`cont-${tipo}`} title="Quadro de contingência por prognóstico" hint={`Ano ${year}, até ${MONTH_NAMES[month - 1]}. Resultados = saldo inicial + novos − encerrados. % de gasto = valor pago ÷ risco dos encerrados. Economia = risco dos encerrados − valor pago.`}>
      <div className="flex flex-col gap-2">
        <Sub>Valor em andamento por prognóstico (resultados)</Sub>
        <SegmentedBar label="Valor em andamento por prognóstico" format={compactBrl} parts={[
          { name: 'Provável', value: Math.max(0, t.lines.find((l) => l.key === 'probable')?.resV ?? 0), color: 's1' },
          { name: 'Possível', value: Math.max(0, t.lines.find((l) => l.key === 'possible')?.resV ?? 0), color: 's3' },
          { name: 'Remoto', value: Math.max(0, t.lines.find((l) => l.key === 'remote')?.resV ?? 0), color: 's2' },
          { name: 'Sem prognóstico', value: Math.max(0, t.lines.find((l) => l.key === 'none')?.resV ?? 0), color: 's4' },
        ]} />
      </div>
      <Table>
        <thead>
          <tr><th rowSpan={2}>Prognóstico</th><th colSpan={2} className="text-center">Saldo inicial</th><th colSpan={2} className="text-center">Encerrados</th><th colSpan={2} className="text-center">Novos</th><th colSpan={2} className="text-center">Resultados</th><th rowSpan={2} className="text-right">Valor pago</th><th rowSpan={2} className="text-right">% de gasto</th><th rowSpan={2} className="text-right">Economia</th></tr>
          <tr>{['Qnt', 'Valor', 'Qnt', 'Valor de risco', 'Qnt', 'Valor', 'Qnt', 'Valor'].map((h, i) => <th key={i} className="text-right">{h}</th>)}</tr>
        </thead>
        <tbody>
          {all.map((l) => (
            <tr key={l.key} className={l.key === 'total' ? 'font-extrabold' : ''}>
              <td className="font-bold">{label(l.key)}</td>
              <td className={R}>{l.iniQ}</td><td className={R}>{brl(l.iniV)}</td><td className={R}>{l.encQ}</td><td className={R}>{brl(l.encV)}</td>
              <td className={R}>{l.novQ}</td><td className={R}>{brl(l.novV)}</td><td className={R}>{l.resQ}</td><td className={R}>{brl(l.resV)}</td>
              <td className={R}>{brl(l.pago)}</td><td className={R}>{pct(l.pctGasto)}</td><td className={R}><Var v={l.economia} kind="money" goodWhenDown={false} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function GoalsBlock({ cases, year, month, g }: { cases: CaseRow[]; year: number; month: number; g: { stock: number; novos: number } }) {
  const r = goals(cases, year, month, g.stock, g.novos);
  return (
    <Card id={`metas-${year}`} title="Metas de fechamento" hint={`Até ${MONTH_NAMES[month - 1]} de ${year}. As metas são editáveis em “Configuração” (rodapé desta tela).`}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-control bg-bg p-3.5">
          <div className="text-[13px] font-extrabold text-text-muted">Meta de fechamento do estoque ({g.stock}%)</div>
          <div className="text-sm">Saldo de processos em 31/12/{year - 1}: <strong>{r.stock.saldo}</strong></div>
          <div className="text-sm">Processos fechados desse saldo: <strong>{r.stock.fechados}</strong></div>
          <Progress value={r.stock.pct} goal={g.stock} />
        </div>
        <div className="flex flex-col gap-2 rounded-control bg-bg p-3.5">
          <div className="text-[13px] font-extrabold text-text-muted">Meta de fechamento dos novos ({g.novos}%)</div>
          <div className="text-sm">Saldo de processos novos (recebidos no ano): <strong>{r.novos.saldo}</strong></div>
          <div className="text-sm">Processos fechados desse saldo: <strong>{r.novos.fechados}</strong></div>
          <Progress value={r.novos.pct} goal={g.novos} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-control bg-bg p-3.5"><div className="text-xs font-bold text-text-muted">Valor pago no ano</div><div className="text-xl font-extrabold">{brl(r.pago)}</div></div>
        <div className="rounded-control bg-bg p-3.5"><div className="text-xs font-bold text-text-muted">% de gasto real</div><div className="text-xl font-extrabold">{pct(r.pctGasto)}</div></div>
        <div className="rounded-control bg-bg p-3.5"><div className="text-xs font-bold text-text-muted">Economia real</div><div className="text-xl font-extrabold"><Var v={r.economia} kind="money" goodWhenDown={false} /></div></div>
      </div>
    </Card>
  );
}

function ComparisonBlocks({ cases, year, month, tipo }: { cases: CaseRow[]; year: number; month: number; tipo: string }) {
  const a = annualComparison(cases, year);
  const m = monthlyAccumulated(cases, year, month);
  return (
    <>
      <Card id={`anual-${tipo}`} title={`Comparativo anual ${year - 1} × ${year}`} hint="Estoque = processos em andamento em 31/12 do ano anterior ao da linha.">
        <ColumnChart label={`Comparativo anual de processos ${year - 1} e ${year}`} categories={a.map((r) => String(r.year))} series={[{ name: 'Estoque', color: 's1', values: a.map((r) => r.estQ) }, { name: 'Recebidos', color: 's2', values: a.map((r) => r.recQ) }, { name: 'Fechados', color: 's3', values: a.map((r) => r.encQ) }]} height={200} width={560} className="max-w-3xl" />
        <Legend items={[{ name: 'Estoque', color: 's1' }, { name: 'Recebidos', color: 's2' }, { name: 'Fechados', color: 's3' }]} />
        <DeltaChips items={[
          { label: `Estoque ${year - 1}→${year}`, node: <Var v={variation(a[1].estQ, a[0].estQ)} /> },
          { label: 'Recebidos', node: <Var v={variation(a[1].recQ, a[0].recQ)} /> },
          { label: 'Fechados', node: <Var v={variation(a[1].encQ, a[0].encQ)} goodWhenDown={false} /> },
          { label: 'Valor pago', node: <Var v={variation(a[1].pago, a[0].pago)} /> },
        ]} />
        <Table>
          <thead><tr><th>Ano</th><th className="text-right">Estoque (Qnt)</th><th className="text-right">Valor de risco do estoque</th><th className="text-right">Recebidos (Qnt)</th><th className="text-right">Valor de risco dos recebidos</th><th className="text-right">Fechados (Qnt)</th><th className="text-right">Risco dos fechados</th><th className="text-right">Valor pago</th><th className="text-right">Economia</th><th className="text-right">% de gasto</th></tr></thead>
          <tbody>{a.map((r) => (
            <tr key={r.year}><td className="font-extrabold">{r.year}</td><td className={R}>{r.estQ}</td><td className={R}>{brl(r.estV)}</td><td className={R}>{r.recQ}</td><td className={R}>{brl(r.recV)}</td><td className={R}>{r.encQ}</td><td className={R}>{brl(r.encV)}</td><td className={R}>{brl(r.pago)}</td><td className={R}>{brl(r.economia)}</td><td className={R}>{pct(r.pctGasto)}</td></tr>
          ))}</tbody>
        </Table>
      </Card>
      <Card id={`mensal-${tipo}`} title={`Comparativo mensal ${year - 1} × ${year}`} hint={`Acumulado de janeiro até ${MONTH_NAMES[month - 1]}.`}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2"><Sub>Recebidos e fechados</Sub>
            <ColumnChart label="Recebidos e fechados no acumulado" categories={m.rows.map((r) => String(r.year))} series={[{ name: 'Recebidos', color: 's2', values: m.rows.map((r) => r.recQ) }, { name: 'Fechados', color: 's3', values: m.rows.map((r) => r.encQ) }]} height={200} width={420} />
            <Legend items={[{ name: 'Recebidos', color: 's2' }, { name: 'Fechados', color: 's3' }]} /></div>
          <div className="flex flex-col gap-2"><Sub>Valor pago</Sub>
            <ColumnChart label="Valor pago no acumulado" categories={m.rows.map((r) => String(r.year))} series={[{ name: 'Valor pago', color: 's1', values: m.rows.map((r) => r.pago) }]} format={compactBrl} money height={200} width={420} /></div>
        </div>
        <DeltaChips items={[
          { label: 'Recebidos', node: <Var v={variation(m.rows[1].recQ, m.rows[0].recQ)} /> },
          { label: 'Fechados', node: <Var v={variation(m.rows[1].encQ, m.rows[0].encQ)} goodWhenDown={false} /> },
          { label: 'Valor pago', node: <Var v={m.diffPct} /> },
        ]} />
        <Table>
          <thead><tr><th>Período</th><th className="text-right">Recebidos</th><th className="text-right">Valor de risco</th><th className="text-right">Fechados</th><th className="text-right">Risco dos fechados</th><th className="text-right">Valor pago</th><th className="text-right">% de gasto</th><th className="text-right">Economia</th><th className="text-right">Diferença de valor pago (R$)</th><th className="text-right">Diferença (%)</th></tr></thead>
          <tbody>{m.rows.map((r, i) => (
            <tr key={r.year}><td className="font-extrabold">Até {SHORT[month - 1]}/{r.year}</td><td className={R}>{r.recQ}</td><td className={R}>{brl(r.recV)}</td><td className={R}>{r.encQ}</td><td className={R}>{brl(r.encV)}</td><td className={R}>{brl(r.pago)}</td><td className={R}>{pct(r.pctGasto)}</td><td className={R}>{brl(r.economia)}</td>
              <td className={R}>{i === 1 ? <Var v={m.diffPago} kind="money" /> : '—'}</td><td className={R}>{i === 1 ? <Var v={m.diffPct} /> : '—'}</td></tr>
          ))}</tbody>
        </Table>
      </Card>
    </>
  );
}

function IncreaseBlock({ cases, year, month, civil, diarias }: { cases: CaseRow[]; year: number; month: number; civil: boolean; diarias?: Diarias }) {
  const blocks = [['annual', `Anual (${year - 1} × ${year})`], ['accumulated', `Acumulado até ${MONTH_NAMES[month - 1]} (${year - 1} × ${year})`]] as const;
  return (
    <Card id={`aumento-${civil}`} title={civil ? 'Aumento de diárias e processos' : 'Aumento de processos'}
      hint="Valor de risco = soma do risco dos processos recebidos no período. Valor de contingência = risco dos processos em andamento no fechamento do período. Variação % = (ano − ano anterior) ÷ ano anterior.">
      <div className="grid gap-4 lg:grid-cols-2">
        {blocks.map(([scope, title]) => {
          const x = increase(cases, year, month, scope, diarias);
          return (
            <div key={scope} className="flex min-w-0 flex-col gap-2">
              <div className="text-[13px] font-extrabold text-text-muted">{title}</div>
              <Table>
                <thead><tr><th></th>{civil && <th className="text-right">Diárias</th>}<th className="text-right">Processos</th><th className="text-right">Valor de risco</th><th className="text-right">Valor de contingência</th></tr></thead>
                <tbody>
                  {x.rows.map((r) => <tr key={r.year}><td className="font-extrabold">{r.year}</td>{civil && <td className={R}>{n(r.diarias)}</td>}<td className={R}>{r.proc}</td><td className={R}>{brl(r.risk)}</td><td className={R}>{brl(r.cont)}</td></tr>)}
                  <tr><td className="font-bold">% de aumento</td>{civil && <td className={R}><Var v={x.pctDiarias} /></td>}<td className={R}><Var v={x.pctProc} /></td><td className={R}><Var v={x.pctRisk} /></td><td className={R}><Var v={x.pctCont} /></td></tr>
                </tbody>
              </Table>
            </div>
          );
        })}
      </div>
      {civil && !diarias?.size && <p className="text-sm text-text-muted">Diárias ainda não lançadas: a coluna aparece com “—” até alguém registrar o volume mensal em “Configuração”.</p>}
    </Card>
  );
}

function CausesBlocks({ cases, year, month }: { cases: CaseRow[]; year: number; month: number }) {
  const byYear = causesByYear(cases, year);
  const acc = causesAccumulated(cases, year, month);
  return (
    <>
      <Card id="causas-ano" title="Principais causas por ano" hint={`Ordenadas pela quantidade de recebidos em ${year}; as 8 primeiras estão em destaque. Os objetos vêm do cadastro de objetos (Administração, Listas).`}>
        <Table>
          <thead>
            <tr><th rowSpan={2}>Objeto</th>{[year - 1, year].map((y) => <th key={y} colSpan={6} className="text-center">{y}</th>)}</tr>
            <tr>{[0, 1].flatMap((i) => ['Recebidos', 'Valor de risco', 'TM risco', 'Fechados', 'Valor pago', 'TM pago'].map((h) => <th key={`${i}${h}`} className="text-right">{h}</th>))}</tr>
          </thead>
          <tbody>
            {byYear.length === 0 && <tr><td colSpan={13} className="text-text-muted">Sem processos cíveis com objeto preenchido.</td></tr>}
            {byYear.map((r) => (
              <tr key={r.label} className={r.top ? 'bg-surface-2' : ''}>
                <td className={r.top ? 'font-extrabold' : 'font-bold'}>{r.label}</td>
                {[r.prev, r.cur].flatMap((c, i) => [<td key={`a${i}`} className={R}>{c.qtyRec}</td>, <td key={`b${i}`} className={R}>{brl(c.risk)}</td>, <td key={`c${i}`} className={R}>{brl(c.tmRisk)}</td>, <td key={`d${i}`} className={R}>{c.qtyClosed}</td>, <td key={`e${i}`} className={R}>{brl(c.paid)}</td>, <td key={`f${i}`} className={R}>{brl(c.tmPaid)}</td>])}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <Card id="causas-mes" title="Principais causas por mês (acumulado)" hint={`Janeiro até ${MONTH_NAMES[month - 1]}, todos os objetos.`}>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-3"><Sub>Processos recebidos em {year}</Sub><BarList rows={acc.filter((r) => r.qty > 0).sort((x, y) => y.qty - x.qty).map((r) => ({ label: r.label, value: r.qty }))} limit={10} empty="Sem dados no período." /></div>
          <div className="flex flex-col gap-3"><Sub>Valor pago em {year}</Sub><BarList color="s2" format={compactBrl} rows={acc.filter((r) => r.paid > 0).sort((x, y) => y.paid - x.paid).map((r) => ({ label: r.label, value: r.paid }))} limit={10} empty="Sem pagamentos no período." /></div>
        </div>
        <Table>
          <thead><tr><th>Causa</th><th className="text-right">Qtd {year - 1}</th><th className="text-right">Qtd {year}</th><th className="text-right">% de crescimento</th><th className="text-right">Valor de risco</th><th className="text-right">TM risco</th><th className="text-right">Qtd fechados</th><th className="text-right">Valor pago</th><th className="text-right">TM pago</th></tr></thead>
          <tbody>
            {acc.length === 0 && <tr><td colSpan={9} className="text-text-muted">Sem dados no período.</td></tr>}
            {acc.map((r) => (
              <tr key={r.label}><td className="font-bold">{r.label}</td><td className={R}>{r.qtyPrev}</td><td className={R}>{r.qty}</td><td className={R}><Var v={r.growth} /></td><td className={R}>{brl(r.risk)}</td><td className={R}>{brl(r.tmRisk)}</td><td className={R}>{r.qtyClosed}</td><td className={R}>{brl(r.paid)}</td><td className={R}>{brl(r.tmPaid)}</td></tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}

function LaborRankings({ cases, year }: { cases: CaseRow[]; year: number }) {
  const claims = claimsRanking(cases, year);
  const stores = storeRanking(cases, year);
  return (
    <>
      <Card id="pedidos" title="Principais pedidos trabalhistas" hint={`Processos recebidos em ${year}, por pedido (o campo Pedidos é lido separando por “/”).`}>
        <BarList rows={claims.map((c) => ({ label: c.label, value: c.n }))} limit={15} empty="Sem pedidos preenchidos nos processos recebidos neste ano." />
        <details><summary className="cursor-pointer text-[13px] font-bold text-soft">Ver tabela dos números</summary>
        <Table>
          <thead><tr><th>#</th><th>Pedido</th><th className="text-right">Processos</th></tr></thead>
          <tbody>
            {claims.length === 0 && <tr><td colSpan={3} className="text-text-muted">Sem pedidos preenchidos nos processos recebidos neste ano.</td></tr>}
            {claims.slice(0, 15).map((c, i) => <tr key={c.label}><td>{i + 1}</td><td className="font-bold">{c.label}</td><td className={R}>{c.n}</td></tr>)}
          </tbody>
        </Table></details>
      </Card>
      <Card id="lojas" title="Ranking de lojas com processos trabalhistas" hint="Por centro de custo/loja, pelo ano de recebimento.">
        <div className="grid gap-4 md:grid-cols-3">
          {stores.map((s) => (
            <div key={s.year} className="flex min-w-0 flex-col gap-3">
              <Sub>{s.year} · {s.total} processos</Sub>
              <BarList rows={s.rows.map((r) => ({ label: r.store, value: r.n }))} limit={8} empty="Sem processos." />
              <details><summary className="cursor-pointer text-[13px] font-bold text-soft">Ver tabela</summary>
              <Table>
                <thead><tr><th>{s.year}</th><th className="text-right">Qtd</th></tr></thead>
                <tbody>
                  {s.rows.length === 0 && <tr><td colSpan={2} className="text-text-muted">Sem processos.</td></tr>}
                  {s.rows.map((r) => <tr key={r.store}><td className="font-bold">{r.store}</td><td className={R}>{r.n}</td></tr>)}
                  <tr><td className="font-extrabold">TOTAL</td><td className={`${R} font-extrabold`}>{s.total}</td></tr>
                </tbody>
              </Table></details>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

export default async function ContenciosoPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireUser();
  const sp = await searchParams;
  const today = todayInSaoPaulo();
  const year = /^\d{4}$/.test(one(sp.ano)) ? Number(one(sp.ano)) : Number(today.slice(0, 4));
  const month = /^\d{1,2}$/.test(one(sp.mes)) && Number(one(sp.mes)) >= 1 && Number(one(sp.mes)) <= 12 ? Number(one(sp.mes)) : Number(today.slice(5, 7));
  const aba = ABAS.find(([k]) => k === one(sp.aba))?.[0] ?? 'civil';
  const canWrite = session.user.role !== 'viewer';
  const href = (a: string) => `/paineis/contencioso?${new URLSearchParams({ aba: a, ano: String(year), mes: String(month) })}`;

  const [civil, labor, g, diarias] = await Promise.all([loadCases('civil'), loadCases('labor'), getGoals(), getDiarias()]);
  const payments = aba === 'pagamentos' ? await loadPayments('') : [];
  const years = Array.from({ length: 9 }, (_, i) => Number(today.slice(0, 4)) + 1 - i);
  const withoutReceived = civil.withoutReceived + labor.withoutReceived;

  return (
    <>
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
            <h1 className="text-[28px] font-extrabold">Painel de Contencioso</h1>
            <p className="max-w-3xl text-[15px] text-text-muted">Apuração do Jurídico calculada dos processos cadastrados (substitui a aba “Ap Trabalhista”). <Link href="/paineis">Voltar aos painéis gerais</Link></p>
          </div>
          <ExportBar excelHref={`/paineis/contencioso/export?ano=${year}&mes=${month}`} />
        </div>
        <form className="flex flex-wrap items-end gap-3" action="/paineis/contencioso">
          <input type="hidden" name="aba" value={aba} />
          <label className="flex flex-col gap-1"><span className="label">Ano de referência</span>
            <select className="input" name="ano" defaultValue={year}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className="label">Mês de corte</span>
            <select className="input" name="mes" defaultValue={month}>{MONTH_NAMES.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select></label>
          <button className="btn" type="submit">Aplicar</button>
        </form>
      </header>

      <nav aria-label="Tipo de processo" className="flex flex-wrap gap-1 border-b border-border">
        {ABAS.map(([k, l]) => (
          <Link key={k} href={href(k)} aria-current={aba === k ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-10 items-center border-b-[3px] px-4 text-sm font-extrabold no-underline ${aba === k ? 'border-primary text-text hover:text-text' : 'border-transparent text-text-muted hover:text-text'}`}>{l}</Link>
        ))}
      </nav>
      {(aba === 'civil' || aba === 'labor') && <Hero cases={(aba === 'civil' ? civil : labor).cases} year={year} month={month} today={today} g={g} />}

      {withoutReceived > 0 && (
        <p role="status" className="rounded-control bg-warn-bg px-3.5 py-2.5 text-sm font-bold text-warn">
          {withoutReceived} processo(s) sem data de recebimento: nesses casos o painel usa a data de cadastro. Preencha o recebimento para o fluxo e os comparativos ficarem exatos.
        </p>
      )}

      <div className="flex flex-col gap-4">
        {aba === 'civil' && (
          <>
            <FlowBlock title="cíveis" cases={civil.cases} year={year} today={today} />
            <ContingencyBlock cases={civil.cases} year={year} month={month} tipo="civil" />
            <GoalsBlock cases={civil.cases} year={year} month={month} g={g} />
            <ComparisonBlocks cases={civil.cases} year={year} month={month} tipo="civil" />
            <IncreaseBlock cases={civil.cases} year={year} month={month} civil diarias={diarias} />
            <CausesBlocks cases={civil.cases} year={year} month={month} />
          </>
        )}
        {aba === 'labor' && (
          <>
            <FlowBlock title="trabalhistas" cases={labor.cases} year={year} today={today} />
            <ContingencyBlock cases={labor.cases} year={year} month={month} tipo="labor" />
            <GoalsBlock cases={labor.cases} year={year} month={month} g={g} />
            <ComparisonBlocks cases={labor.cases} year={year} month={month} tipo="labor" />
            <IncreaseBlock cases={labor.cases} year={year} month={month} civil={false} />
            <LaborRankings cases={labor.cases} year={year} />
          </>
        )}
        {aba === 'consolidado' && <ConsolidatedBlock civil={civil.cases} labor={labor.cases} year={year} month={month} g={g} />}
        {aba === 'pagamentos' && <PaymentsBlock payments={payments} year={year} month={month} />}
      </div>

      {canWrite && (
        <section className="card flex flex-col gap-4 p-5 print:hidden" aria-labelledby="h-config">
          <h2 id="h-config" className="text-[17px] font-extrabold">Configuração</h2>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-extrabold">Metas de fechamento (%)</h3>
              <ActionForm action={saveGoalsAction} submitLabel="Salvar metas" className="grid items-end gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1"><span className="label">Estoque (saldo de 31/12)</span><input className="input" name="stock" type="number" step="0.1" min="1" max="100" defaultValue={g.stock} required /></label>
                <label className="flex flex-col gap-1"><span className="label">Novos (recebidos no ano)</span><input className="input" name="novos" type="number" step="0.1" min="1" max="100" defaultValue={g.novos} required /></label>
              </ActionForm>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-extrabold">Diárias de locação (volume da operação)</h3>
              <ActionForm action={saveDiariasAction} submitLabel="Salvar diárias" className="grid items-end gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1"><span className="label">Ano</span><input className="input" name="year" type="number" min="2000" max="2100" defaultValue={year} required /></label>
                <label className="flex flex-col gap-1"><span className="label">Mês</span><select className="input" name="month" defaultValue={month}>{MONTH_NAMES.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select></label>
                <label className="flex flex-col gap-1"><span className="label">Quantidade (vazio remove)</span><input className="input" name="quantity" inputMode="numeric" /></label>
              </ActionForm>
              <p className="text-xs text-text-muted">Lançadas em {year}: {Array.from({ length: 12 }, (_, i) => diarias.get(`${year}-${String(i + 1).padStart(2, '0')}`)).filter((v) => v !== undefined).length} de 12 meses.</p>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function Hero({ cases, year, month, today, g }: { cases: CaseRow[]; year: number; month: number; today: string; g: { stock: number; novos: number } }) {
  const f = monthlyFlow(cases, year, today).slice(0, month);
  const r = goals(cases, year, month, g.stock, g.novos);
  const t = contingencyTable(cases, year, month).total;
  const ent = f.reduce((s, x) => s + x.ent, 0), sai = f.reduce((s, x) => s + x.sai, 0);
  const eco = r.economia;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
      <Stat label="Em andamento" value={fmtInt(f[f.length - 1]?.and ?? 0)} sub={`fim de ${MONTH_NAMES[month - 1].toLowerCase()}`} />
      <Stat label={`Entradas em ${year}`} value={fmtInt(ent)} sub={`${fmtInt(sai)} saídas no período`} />
      <Stat label="Valor em andamento" value={compactBrl(Math.max(0, t.resV))} sub="risco dos processos abertos" />
      <Stat label="Valor pago no ano" value={compactBrl(r.pago)} sub={`% de gasto: ${pct(r.pctGasto)}`} />
      <Stat label="Economia real" value={eco === null || eco === undefined ? '—' : `${eco < 0 ? '−' : ''}${compactBrl(Math.abs(eco))}`} tone={!eco ? undefined : eco > 0 ? 'ok' : 'danger'} sub="risco dos encerrados − pago" />
    </div>
  );
}

function ConsolidatedBlock({ civil, labor, year, month, g }: { civil: CaseRow[]; labor: CaseRow[]; year: number; month: number; g: { stock: number; novos: number } }) {
  const c = consolidated(civil, labor, year, month, g.stock, g.novos);
  return (
    <Card id="consolidado" title="Consolidado: Cível + Trabalhista" hint={`Até ${MONTH_NAMES[month - 1]} de ${year}.`}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-control bg-bg p-3.5">
          <div className="text-[13px] font-extrabold text-text-muted">Total de processos fechados do estoque (meta {g.stock}%)</div>
          <div className="text-sm">Saldo em 31/12/{year - 1}: <strong>{c.stock.saldo}</strong> · Fechados do saldo: <strong>{c.stock.fechados}</strong></div>
          <Progress value={c.stock.pct} goal={g.stock} />
        </div>
        <div className="flex flex-col gap-2 rounded-control bg-bg p-3.5">
          <div className="text-[13px] font-extrabold text-text-muted">Total de processos novos fechados (meta {g.novos}%)</div>
          <div className="text-sm">Saldo de novos: <strong>{c.novos.saldo}</strong> · Fechados: <strong>{c.novos.fechados}</strong></div>
          <Progress value={c.novos.pct} goal={g.novos} />
        </div>
      </div>
      <div className="rounded-control bg-bg p-3.5"><div className="text-xs font-bold text-text-muted">Economia total Cível + Trabalhista</div><div className="text-xl font-extrabold"><Var v={c.economia} kind="money" goodWhenDown={false} /></div></div>
      <div className="flex flex-col gap-2"><Sub>Valor pago Cível + Trabalhista (acumulado)</Sub>
        <ColumnChart label="Valor pago acumulado, ano anterior e ano atual" categories={[`Até ${SHORT[month - 1]}/${year - 1}`, `Até ${SHORT[month - 1]}/${year}`]} series={[{ name: 'Valor pago', color: 's1', values: [c.pago.prev, c.pago.cur] }]} format={compactBrl} money height={200} width={420} /></div>
      <Table>
        <thead><tr><th>Valor pago Cível + Trabalhista</th><th className="text-right">Até {SHORT[month - 1]}/{year - 1}</th><th className="text-right">Até {SHORT[month - 1]}/{year}</th><th className="text-right">Diferença (R$)</th><th className="text-right">Diferença (%)</th></tr></thead>
        <tbody><tr><td className="font-bold">Total pago</td><td className={R}>{brl(c.pago.prev)}</td><td className={R}>{brl(c.pago.cur)}</td><td className={R}><Var v={c.pago.diff} kind="money" /></td><td className={R}><Var v={c.pago.pct} /></td></tr></tbody>
      </Table>
    </Card>
  );
}

function PaymentsBlock({ payments, year, month }: { payments: import('@/lib/indicators').PaymentRow[]; year: number; month: number }) {
  const p = paymentsByKind(payments, year, month);
  return (
    <Card id="pagamentos" title="Pagamentos por tipo" hint={`Cível + Trabalhista, pela data de pagamento. “Valor pago” dos indicadores soma só Condenação e Acordo dos processos encerrados; custas, depósitos, honorários, correspondente e escritório externo ficam aqui, discriminados.`}>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-3"><Sub>Por tipo, até {SHORT[month - 1]}/{year}</Sub><BarList format={compactBrl} rows={p.rows.map((r) => ({ label: r.label, value: r.cur }))} empty="Sem pagamentos." /></div>
        <div className="flex flex-col gap-2"><Sub>Total pago mês a mês em {year}</Sub>
          <ColumnChart label={`Total pago por mês em ${year}`} categories={SHORT.map((x) => x)} series={[{ name: 'Total pago', color: 's1', values: p.total.months }]} format={compactBrl} money height={210} width={460} /></div>
      </div>
      <Table>
        <thead><tr><th>Tipo</th><th className="text-right">Até {SHORT[month - 1]}/{year - 1}</th><th className="text-right">Até {SHORT[month - 1]}/{year}</th><th className="text-right">Diferença (R$)</th><th className="text-right">Diferença (%)</th></tr></thead>
        <tbody>
          {[...p.rows, p.total].map((r) => (
            <tr key={r.kind} className={r.kind === 'total' ? 'font-extrabold' : ''}><td className="font-bold">{r.label}</td><td className={R}>{brl(r.prev)}</td><td className={R}>{brl(r.cur)}</td><td className={R}><Var v={r.diff} kind="money" /></td><td className={R}><Var v={r.pct} /></td></tr>
          ))}
        </tbody>
      </Table>
      <div className="text-[13px] font-extrabold text-text-muted">Mês a mês em {year}</div>
      <Table>
        <thead><tr><th>Tipo</th>{SHORT.map((s) => <th key={s} className="text-right">{s}</th>)}</tr></thead>
        <tbody>
          {[...p.rows, p.total].map((r) => (
            <tr key={r.kind} className={r.kind === 'total' ? 'font-extrabold' : ''}><td className="font-bold">{r.label}</td>{r.months.map((v, i) => <td key={i} className={R}>{v ? money(v) : '—'}</td>)}</tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
