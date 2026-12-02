import { describe, expect, it } from 'vitest';
import {
  annualComparison, causesAccumulated, claimsRanking, consolidated, contingencyTable, goals, increase, monthlyAccumulated, monthlyFlow,
  paymentsByKind, ratio, storeRanking, variation, type CaseRow,
} from '@/lib/indicators';

const c = (o: Partial<CaseRow> & { risk?: number; prog?: 'probable' | 'possible' | 'remote' }): CaseRow => ({
  received: null, closed: null, subject: null, store: null, claims: null, paid: 0,
  risks: o.risk !== undefined ? [{ at: '2020-01-01', prognosis: o.prog ?? 'possible', total: o.risk }] : [], ...o,
});

const cases: CaseRow[] = [
  c({ received: '2025-03-10', risk: 1000, prog: 'probable', subject: 'No Show', store: 'ssa' }), // estoque, continua aberto
  c({ received: '2025-04-10', closed: '2026-02-15', risk: 2000, prog: 'possible', paid: 500, subject: '404' }), // estoque, fechado em 2026
  c({ received: '2026-01-20', risk: 400, prog: 'remote', subject: 'No Show', store: 'SSA' }), // novo aberto
  c({ received: '2026-02-01', closed: '2026-03-05', risk: 600, prog: 'possible', paid: 100, subject: 'No Show' }), // novo e fechado
  c({ received: '2024-06-01', closed: '2025-05-01', risk: 300, prog: 'remote', paid: 300 }), // fechado em 2025
];

describe('fórmulas base', () => {
  it('divisão por zero vira null e a variação usa (A − A-1) ÷ A-1', () => {
    expect(ratio(1, 0)).toBeNull();
    expect(variation(120, 100)).toBeCloseTo(0.2);
    expect(variation(5, 0)).toBeNull();
    expect(variation(null, 10)).toBeNull();
  });
});

describe('fluxo mensal', () => {
  it('remanescente de janeiro é o saldo de 31/12 e em andamento = remanescente + entrada − saída', () => {
    const f = monthlyFlow(cases, 2026, '2026-03-15');
    expect(f[0].rem).toBe(2); // abertos em 31/12/2025: os dois de 2025 (o de 2024 fechou em 05/2025)
    expect(f[0]).toMatchObject({ ent: 1, sai: 0, and: 3 });
    expect(f[1]).toMatchObject({ rem: 3, ent: 1, sai: 1, and: 3 });
    expect(f[2]).toMatchObject({ rem: 3, ent: 0, sai: 1, and: 2 });
    expect(f[5]).toMatchObject({ projected: true, ent: 0, sai: 0, rem: 2, and: 2 });
  });
});

describe('contingência por prognóstico', () => {
  it('saldo inicial + novos − encerrados = resultados; % de gasto e economia sobre os encerrados', () => {
    const t = contingencyTable(cases, 2026, 3);
    expect(t.total).toMatchObject({ iniQ: 2, iniV: 3000, encQ: 2, encV: 2600, novQ: 2, novV: 1000, resQ: 2, resV: 1400, pago: 600, economia: 2000 });
    expect(t.total.pctGasto).toBeCloseTo(600 / 2600);
    const possible = t.lines.find((l) => l.key === 'possible')!;
    expect(possible).toMatchObject({ iniQ: 1, encQ: 2, novQ: 1, resQ: 0 });
    expect(t.lines.map((l) => l.key)).toEqual(['possible', 'probable', 'remote']); // sempre os três, mesmo com zero
  });
  it('sem nenhum processo mostra os três prognósticos zerados e sem NaN', () => {
    const t = contingencyTable([], 2026, 3);
    expect(t.lines).toHaveLength(3);
    expect(t.total.pctGasto).toBeNull();
  });
});

describe('metas', () => {
  it('fechados do estoque ÷ saldo e fechados dos novos ÷ recebidos no ano', () => {
    const g = goals(cases, 2026, 3, 65, 38);
    expect(g.stock).toMatchObject({ saldo: 2, fechados: 1, meta: 65 });
    expect(g.stock.pct).toBeCloseTo(0.5);
    expect(g.novos).toMatchObject({ saldo: 2, fechados: 1 });
    expect(g).toMatchObject({ pago: 600, economia: 2000 });
  });
  it('respeita o mês de corte', () => {
    expect(goals(cases, 2026, 2, 65, 38).stock.fechados).toBe(1);
    expect(goals(cases, 2026, 1, 65, 38).stock.fechados).toBe(0);
  });
});

describe('comparativos', () => {
  it('anual: A-1 e A, com economia e % de gasto', () => {
    const [prev, cur] = annualComparison(cases, 2026);
    expect(prev).toMatchObject({ year: 2025, estQ: 1, recQ: 2, encQ: 1, encV: 300, pago: 300, economia: 0 });
    expect(cur).toMatchObject({ estQ: 2, recQ: 2, encQ: 2, encV: 2600, pago: 600 });
    expect(prev.pctGasto).toBeCloseTo(1);
  });
  it('mensal acumulado: diferença de valor pago entre os anos', () => {
    const m = monthlyAccumulated(cases, 2026, 3);
    expect(m.rows[0]).toMatchObject({ recQ: 1, encQ: 0, pago: 0 });
    expect(m.rows[1].pago).toBe(600);
    expect(m.diffPago).toBe(600);
    expect(m.diffPct).toBeNull(); // ano anterior 0: sem divisão por zero
  });
  it('aumento de processos e de valor de contingência; diárias só quando lançadas', () => {
    const d = new Map([['2025-01', 100], ['2025-02', 100], ['2026-01', 150], ['2026-02', 150]]);
    const acc = increase(cases, 2026, 2, 'accumulated', d);
    expect(acc.rows[0]).toMatchObject({ diarias: 200, proc: 0 });
    expect(acc.rows[1]).toMatchObject({ diarias: 300, proc: 2 });
    expect(acc.pctDiarias).toBeCloseTo(0.5);
    expect(acc.pctProc).toBeNull();
    expect(increase(cases, 2026, 2, 'annual').rows[1].diarias).toBeNull();
    // contingência no fechamento do período: em andamento em 28/02/2026 pelo risco da época
    expect(acc.rows[1].cont).toBe(1000 + 400 + 600);
  });
});

describe('causas, pedidos e lojas', () => {
  it('causas por mês: quantidade dos dois anos, crescimento e ticket médio', () => {
    const r = causesAccumulated(cases, 2026, 3).find((x) => x.label === 'No Show')!;
    expect(r).toMatchObject({ qtyPrev: 1, qty: 2, qtyClosed: 1, paid: 100, risk: 1000 });
    expect(r.growth).toBeCloseTo(1);
    expect(r.tmRisk).toBeCloseTo(500);
    expect(r.tmPaid).toBeCloseTo(100);
  });
  it('o 404 é um objeto normal, separado de No Show', () => {
    const labels = causesAccumulated(cases, 2026, 4).map((x) => x.label);
    expect(labels).toContain('404');
    expect(labels).toContain('No Show');
  });
  it('ranking de pedidos separa por "/" e conta cada pedido uma vez por processo', () => {
    const lab = [
      c({ received: '2026-01-05', claims: 'Horas extras / Danos morais / horas extras' }),
      c({ received: '2026-02-05', claims: 'HORAS EXTRAS/Acúmulo de função' }),
      c({ received: '2025-02-05', claims: 'Danos morais' }),
    ];
    expect(claimsRanking(lab, 2026)).toEqual([{ label: 'Horas extras', n: 2 }, { label: 'Acúmulo de função', n: 1 }, { label: 'Danos morais', n: 1 }]);
  });
  it('ranking de lojas: três anos lado a lado com total, siglas em maiúsculas', () => {
    const [, y25, y26] = storeRanking(cases, 2026);
    expect(y25.rows).toHaveLength(2);
    expect(y25.rows).toEqual(expect.arrayContaining([{ store: 'SSA', n: 1 }, { store: 'Sem loja', n: 1 }]));
    expect(y26.total).toBe(2);
    expect(y26.rows.find((r) => r.store === 'SSA')?.n).toBe(1);
  });
});

describe('consolidado e pagamentos por tipo', () => {
  it('soma Cível + Trabalhista', () => {
    const labor = [c({ received: '2025-06-01', closed: '2026-01-10', risk: 800, paid: 200 })];
    const r = consolidated(cases, labor, 2026, 3, 65, 38);
    expect(r.stock).toMatchObject({ saldo: 3, fechados: 2, meta: 65 });
    expect(r.economia).toBe(2000 + 600);
    expect(r.pago).toMatchObject({ prev: 0, cur: 800, diff: 800 });
  });
  it('cada tipo de pagamento aparece separado, por data de pagamento', () => {
    const p = paymentsByKind([
      { kind: 'court_fees', amount: 50, paidAt: '2026-01-10' }, { kind: 'settlement', amount: 500, paidAt: '2026-02-10' },
      { kind: 'court_fees', amount: 30, paidAt: '2025-01-05' }, { kind: 'deposit', amount: 70, paidAt: '2026-05-01' },
    ], 2026, 3);
    const by = (k: string) => p.rows.find((r) => r.kind === k)!;
    expect(by('court_fees')).toMatchObject({ prev: 30, cur: 50, diff: 20 });
    expect(by('settlement').cur).toBe(500);
    expect(by('deposit').cur).toBe(0); // maio fica depois do corte
    expect(by('deposit').months[4]).toBe(70);
    expect(p.total.cur).toBe(550);
    expect(p.rows.map((r) => r.label)).toEqual(['Condenação', 'Acordo', 'Custas', 'Depósitos', 'Honorários', 'Correspondente', 'Escritório externo']);
  });
});
