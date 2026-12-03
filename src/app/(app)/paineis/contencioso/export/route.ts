import ExcelJS from 'exceljs';
import { todayInSaoPaulo } from '@/lib/deadlines';
import { PROGNOSIS_LABEL } from '@/lib/format';
import {
  annualComparison, causesAccumulated, causesByYear, claimsRanking, consolidated, contingencyTable, goals, increase, monthlyAccumulated,
  monthlyFlow, paymentsByKind, storeRanking, type CaseRow, type Diarias,
} from '@/lib/indicators';
import { MONTH_NAMES } from '@/lib/period';
import { addSheet, exportAllowed, xlsxResponse, type Block } from '@/server/export-xlsx';
import { getDiarias, getGoals, loadCases, loadPayments } from '@/server/indicators';

const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function portfolioBlocks(name: string, cases: CaseRow[], year: number, month: number, today: string, g: { stock: number; novos: number }, diarias: Diarias | undefined, civil: boolean): Block[] {
  const f = monthlyFlow(cases, year, today);
  const t = contingencyTable(cases, year, month);
  const gl = goals(cases, year, month, g.stock, g.novos);
  const an = annualComparison(cases, year);
  const mo = monthlyAccumulated(cases, year, month);
  const prog = (k: string) => (k === 'none' ? 'Sem prognóstico' : k === 'total' ? 'Total' : PROGNOSIS_LABEL[k as 'probable']);
  const blocks: Block[] = [
    {
      title: `Número de processos ${name} em ${year}`, note: 'Remanescente = em andamento do mês anterior; meses com * ainda não começaram (projetados).',
      headers: ['', ...f.map((r) => `${SHORT[r.m - 1]}${r.projected ? '*' : ''}`)],
      rows: [['Remanescente', ...f.map((r) => r.rem)], ['Entrada', ...f.map((r) => r.ent)], ['Saída', ...f.map((r) => r.sai)], ['Em andamento', ...f.map((r) => r.and)]],
    },
    {
      title: 'Quadro de contingência por prognóstico', note: `Ano ${year}, até ${MONTH_NAMES[month - 1]}.`,
      headers: ['Prognóstico', 'Saldo inicial (Qnt)', 'Saldo inicial (Valor)', 'Encerrados (Qnt)', 'Encerrados (Valor de risco)', 'Novos (Qnt)', 'Novos (Valor)', 'Resultados (Qnt)', 'Resultados (Valor)', 'Valor pago', '% de gasto', 'Economia'],
      fmts: ['text', 'int', 'brl', 'int', 'brl', 'int', 'brl', 'int', 'brl', 'brl', 'pct', 'brl'],
      rows: [...t.lines, t.total].map((l) => [prog(l.key), l.iniQ, l.iniV, l.encQ, l.encV, l.novQ, l.novV, l.resQ, l.resV, l.pago, l.pctGasto, l.economia]),
    },
    {
      title: 'Metas de fechamento', note: `Até ${MONTH_NAMES[month - 1]} de ${year}.`,
      headers: ['Meta', 'Saldo de processos', 'Fechados', '% fechado', 'Meta (%)'], fmts: ['text', 'int', 'int', 'pct', 'text'],
      rows: [['Estoque (saldo de 31/12)', gl.stock.saldo, gl.stock.fechados, gl.stock.pct, `${g.stock}%`], ['Novos (recebidos no ano)', gl.novos.saldo, gl.novos.fechados, gl.novos.pct, `${g.novos}%`]],
    },
    {
      title: 'Resultado financeiro das metas', headers: ['Valor pago no ano', '% de gasto real', 'Economia real'], fmts: ['brl', 'pct', 'brl'], rows: [[gl.pago, gl.pctGasto, gl.economia]],
    },
    {
      title: `Comparativo anual ${year - 1} × ${year}`,
      headers: ['Ano', 'Estoque (Qnt)', 'Risco do estoque', 'Recebidos (Qnt)', 'Risco dos recebidos', 'Fechados (Qnt)', 'Risco dos fechados', 'Valor pago', 'Economia', '% de gasto'],
      fmts: ['text', 'int', 'brl', 'int', 'brl', 'int', 'brl', 'brl', 'brl', 'pct'],
      rows: an.map((r) => [String(r.year), r.estQ, r.estV, r.recQ, r.recV, r.encQ, r.encV, r.pago, r.economia, r.pctGasto]),
    },
    {
      title: `Comparativo mensal ${year - 1} × ${year}`, note: `Acumulado de janeiro até ${MONTH_NAMES[month - 1]}.`,
      headers: ['Período', 'Recebidos', 'Valor de risco', 'Fechados', 'Risco dos fechados', 'Valor pago', '% de gasto', 'Economia', 'Diferença de valor pago (R$)', 'Diferença (%)'],
      fmts: ['text', 'int', 'brl', 'int', 'brl', 'brl', 'pct', 'brl', 'brl', 'pct'],
      rows: mo.rows.map((r, i) => [`Até ${SHORT[month - 1]}/${r.year}`, r.recQ, r.recV, r.encQ, r.encV, r.pago, r.pctGasto, r.economia, i === 1 ? mo.diffPago : null, i === 1 ? mo.diffPct : null]),
    },
  ];
  for (const [scope, title] of [['annual', `Aumento ${civil ? 'de diárias e ' : ''}processos, anual (${year - 1} × ${year})`], ['accumulated', `Aumento ${civil ? 'de diárias e ' : ''}processos, acumulado até ${MONTH_NAMES[month - 1]}`]] as const) {
    const x = increase(cases, year, month, scope, diarias);
    blocks.push({
      title, headers: ['Ano', ...(civil ? ['Diárias'] : []), 'Processos', 'Valor de risco', 'Valor de contingência'], fmts: ['text', ...(civil ? (['int'] as const) : []), 'int', 'brl', 'brl'],
      rows: [
        ...x.rows.map((r) => [String(r.year), ...(civil ? [r.diarias] : []), r.proc, r.risk, r.cont]),
        ['% de aumento', ...(civil ? [x.pctDiarias] : []), x.pctProc, x.pctRisk, x.pctCont],
      ],
    });
  }
  return blocks;
}

// Exporta o Painel de Contencioso (todas as abas) para o ano e o mês de corte escolhidos.
export async function GET(req: Request) {
  if (!(await exportAllowed())) return new Response('Não autorizado', { status: 401 });
  const q = new URL(req.url).searchParams;
  const today = todayInSaoPaulo();
  const y = q.get('ano') ?? '';
  const m = q.get('mes') ?? '';
  const year = /^\d{4}$/.test(y) ? Number(y) : Number(today.slice(0, 4));
  const month = /^\d{1,2}$/.test(m) && Number(m) >= 1 && Number(m) <= 12 ? Number(m) : Number(today.slice(5, 7));

  const [civil, labor, g, diarias, payments] = await Promise.all([loadCases('civil'), loadCases('labor'), getGoals(), getDiarias(), loadPayments('')]);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'FocoJur';

  const cv = portfolioBlocks('cíveis', civil.cases, year, month, today, g, diarias, true);
  const byYear = causesByYear(civil.cases, year);
  const acc = causesAccumulated(civil.cases, year, month);
  cv.push(
    {
      title: 'Principais causas por ano', note: 'Objetos com mais recebidos em ' + year + '.',
      headers: ['Objeto', ...[year - 1, year].flatMap((a) => ['Recebidos', 'Valor de risco', 'TM risco', 'Fechados', 'Valor pago', 'TM pago'].map((h) => `${a} · ${h}`))],
      fmts: ['text', ...[0, 1].flatMap(() => (['int', 'brl', 'brl', 'int', 'brl', 'brl'] as const))],
      rows: byYear.map((r) => [r.label, ...[r.prev, r.cur].flatMap((c) => [c.qtyRec, c.risk, c.tmRisk, c.qtyClosed, c.paid, c.tmPaid])]),
    },
    {
      title: 'Principais causas por mês (acumulado)', note: `Janeiro até ${MONTH_NAMES[month - 1]}.`,
      headers: ['Causa', `Qtd ${year - 1}`, `Qtd ${year}`, '% de crescimento', 'Valor de risco', 'TM risco', 'Qtd fechados', 'Valor pago', 'TM pago'],
      fmts: ['text', 'int', 'int', 'pct', 'brl', 'brl', 'int', 'brl', 'brl'],
      rows: acc.map((r) => [r.label, r.qtyPrev, r.qty, r.growth, r.risk, r.tmRisk, r.qtyClosed, r.paid, r.tmPaid]),
    },
  );
  addSheet(wb, 'Cível', cv);

  const lb = portfolioBlocks('trabalhistas', labor.cases, year, month, today, g, undefined, false);
  lb.push({ title: `Principais pedidos trabalhistas (${year})`, headers: ['#', 'Pedido', 'Processos'], fmts: ['text', 'text', 'int'], rows: claimsRanking(labor.cases, year).map((c, i) => [String(i + 1), c.label, c.n]) });
  for (const s of storeRanking(labor.cases, year)) {
    lb.push({ title: `Lojas com processos trabalhistas em ${s.year}`, headers: ['Loja', 'Qtd'], fmts: ['text', 'int'], rows: [...s.rows.map((r) => [r.store, r.n]), ['TOTAL', s.total]] });
  }
  addSheet(wb, 'Trabalhista', lb);

  const c = consolidated(civil.cases, labor.cases, year, month, g.stock, g.novos);
  addSheet(wb, 'Consolidado', [
    {
      title: 'Consolidado Cível + Trabalhista', note: `Até ${MONTH_NAMES[month - 1]} de ${year}.`,
      headers: ['Meta', 'Saldo de processos', 'Fechados', '% fechado', 'Meta (%)'], fmts: ['text', 'int', 'int', 'pct', 'text'],
      rows: [['Estoque (saldo de 31/12)', c.stock.saldo, c.stock.fechados, c.stock.pct, `${g.stock}%`], ['Novos (recebidos no ano)', c.novos.saldo, c.novos.fechados, c.novos.pct, `${g.novos}%`]],
    },
    { title: 'Economia total', headers: ['Economia Cível + Trabalhista'], fmts: ['brl'], rows: [[c.economia]] },
    {
      title: 'Valor pago Cível + Trabalhista', headers: ['', `Até ${SHORT[month - 1]}/${year - 1}`, `Até ${SHORT[month - 1]}/${year}`, 'Diferença (R$)', 'Diferença (%)'], fmts: ['text', 'brl', 'brl', 'brl', 'pct'],
      rows: [['Total pago', c.pago.prev, c.pago.cur, c.pago.diff, c.pago.pct]],
    },
  ]);

  const p = paymentsByKind(payments, year, month);
  addSheet(wb, 'Pagamentos por tipo', [
    {
      title: 'Pagamentos por tipo', note: 'Cível + Trabalhista, pela data de pagamento.',
      headers: ['Tipo', `Até ${SHORT[month - 1]}/${year - 1}`, `Até ${SHORT[month - 1]}/${year}`, 'Diferença (R$)', 'Diferença (%)'], fmts: ['text', 'brl', 'brl', 'brl', 'pct'],
      rows: [...p.rows, p.total].map((r) => [r.label, r.prev, r.cur, r.diff, r.pct]),
    },
    {
      title: `Mês a mês em ${year}`, headers: ['Tipo', ...SHORT], fmts: ['text', ...SHORT.map(() => 'brl' as const)],
      rows: [...p.rows, p.total].map((r) => [r.label, ...r.months]),
    },
  ]);

  return xlsxResponse(wb, `painel-contencioso-${year}-${String(month).padStart(2, '0')}.xlsx`);
}
