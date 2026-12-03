import ExcelJS from 'exceljs';
import { PROGNOSIS_LABEL } from '@/lib/format';
import { PERIOD_MODES_PAINEIS, parsePeriod } from '@/lib/period';
import { dashboardData } from '@/server/dashboards';
import { addSheet, exportAllowed, xlsxResponse } from '@/server/export-xlsx';

// Exporta o Painel geral (mesmos filtros de carteira e período da tela).
export async function GET(req: Request) {
  if (!(await exportAllowed())) return new Response('Não autorizado', { status: 401 });
  const q = new URL(req.url).searchParams;
  const g = (k: string) => q.get(k) ?? undefined;
  const carteira = ['civil', 'labor', 'procon'].includes(q.get('carteira') ?? '') ? (q.get('carteira') as 'civil' | 'labor' | 'procon') : '';
  const period = parsePeriod({ periodo: g('periodo'), mes: g('mes'), ano: g('ano'), de: g('de'), ate: g('ate') }, { allowed: PERIOD_MODES_PAINEIS, fallback: 'all' });
  const d = await dashboardData(carteira, period);
  const k = d.kpi;
  const totalRisk = d.contingency.reduce((s, c) => s + Number(c.total), 0);
  const label = { '': 'Todas as carteiras', civil: 'Cível', labor: 'Trabalhista', procon: 'Procon' }[carteira];

  const wb = new ExcelJS.Workbook();
  wb.creator = 'FocoJur';
  addSheet(wb, 'Resumo', [
    {
      title: 'Painéis · indicadores', note: `${label} · ${period.mode === 'all' ? 'Retrato de hoje' : period.label}`,
      headers: ['Indicador', 'Valor'], fmts: ['text', 'text'],
      rows: [
        ['Em andamento', String(k.open)],
        ['Valor de risco total (provável + possível)', Number(k.risk_total ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })],
        ['Entradas', String(k.entries_period)],
        ['Encerrados', String(k.closed_period)],
        ['Evitáveis (% dos analisados)', k.avoid_known > 0 ? `${Math.round((k.avoid_yes / k.avoid_known) * 100)}%` : '—'],
        ['Carteira parada (30+ dias, exceto aguardando sentença)', String(k.stale)],
      ],
    },
    {
      title: 'Contingência por prognóstico', headers: ['Prognóstico', 'Processos', 'Valor de risco', '% do risco'], fmts: ['text', 'int', 'brl', 'pct'],
      rows: [
        ...(['probable', 'possible', 'remote'] as const).map((p) => {
          const row = d.contingency.find((c) => c.prognosis === p);
          return [PROGNOSIS_LABEL[p], row?.n ?? 0, Number(row?.total ?? 0), totalRisk ? Number(row?.total ?? 0) / totalRisk : null];
        }),
        ['Total', d.contingency.reduce((s, c) => s + c.n, 0), totalRisk, totalRisk ? 1 : null],
      ],
    },
  ]);
  addSheet(wb, 'Por mês', [{ title: 'Entradas e encerramentos por mês', headers: ['Mês', 'Entradas', 'Encerramentos'], fmts: ['text', 'int', 'int'], rows: d.months.map((m) => [m.m, m.entries, m.closed]) }]);
  addSheet(wb, 'Objetos e lojas', [
    { title: 'Processos ativos por objeto', headers: ['Objeto', 'Ativos', 'Evitáveis'], fmts: ['text', 'int', 'int'], rows: d.bySubject.map((s) => [s.label, s.n, s.avoidable]) },
    { title: 'Lojas com mais processos evitáveis', headers: ['Loja', 'Principal objeto', 'Evitáveis', 'Valor pago'], fmts: ['text', 'text', 'int', 'brl'], rows: d.stores.map((s) => [s.store, s.subject ?? '—', s.n, Number(s.paid)]) },
  ]);
  if (carteira === '' || carteira === 'procon') {
    addSheet(wb, 'Procon', [{ title: 'Reclamações em andamento por órgão', headers: ['Órgão', 'Em andamento'], fmts: ['text', 'int'], rows: d.procon.map((p) => [p.label, p.n]) }]);
  }
  return xlsxResponse(wb, `paineis-${carteira || 'todas'}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
