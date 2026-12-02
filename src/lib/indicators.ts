/**
 * Indicadores do Painel de Contencioso (substitui a aba "Ap Trabalhista"). Funções puras: recebem os processos já carregados
 * e calculam tudo; nenhum número é fixo. Datas em 'YYYY-MM-DD' (comparam como texto). Divisão por zero devolve null (a tela mostra "—").
 *
 * Definições (PRD): em andamento em D = recebido até D e não encerrado até D; entrada = recebido no período; saída = encerrado no período;
 * valor pago = condenação + acordo pagos dos processos encerrados; economia = risco dos encerrados − valor pago;
 * % de gasto = valor pago ÷ risco dos encerrados; variação % = (A − A-1) ÷ A-1.
 */
export type Prognosis = 'probable' | 'possible' | 'remote' | 'none';
export const PROGNOSES: Prognosis[] = ['possible', 'probable', 'remote'];

export type RiskRev = { at: string; prognosis: Prognosis; total: number };
export type CaseRow = {
  received: string | null; closed: string | null;
  subject: string | null; store: string | null; claims: string | null;
  risks: RiskRev[]; // em ordem crescente de data; a última é a vigente
  paid: number; // condenação + acordo pagos
};
export type PaymentRow = { kind: string; amount: number; paidAt: string };

export const ratio = (a: number, b: number): number | null => (b ? a / b : null);
export const variation = (now: number | null, before: number | null): number | null => (now === null || before === null || before === 0 ? null : (now - before) / before);
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const pad = (n: number) => String(n).padStart(2, '0');
export const lastDay = (y: number, m: number) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
const first = (y: number) => `${y}-01-01`;

export const riskNow = (c: CaseRow) => c.risks[c.risks.length - 1]?.total ?? 0;
export const progNow = (c: CaseRow): Prognosis => c.risks[c.risks.length - 1]?.prognosis ?? 'none';
/** Revisão vigente na data (a última até a data; se a primeira revisão veio depois, usa ela). */
export function riskAt(c: CaseRow, d: string): RiskRev | null {
  if (!c.risks.length) return null;
  let cur = c.risks[0];
  for (const r of c.risks) if (r.at <= d) cur = r;
  return cur;
}
export const openAt = (c: CaseRow, d: string) => !!c.received && c.received <= d && (!c.closed || c.closed > d);
const recvIn = (c: CaseRow, a: string, b: string) => !!c.received && c.received >= a && c.received <= b;
const closedIn = (c: CaseRow, a: string, b: string) => !!c.closed && c.closed >= a && c.closed <= b;

/** 4.1 Fluxo mensal: remanescente, entrada, saída e em andamento (meses futuros com entrada/saída 0). */
export function monthlyFlow(cases: CaseRow[], year: number, today: string) {
  let rem = cases.filter((c) => openAt(c, lastDay(year - 1, 12))).length;
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1, a = `${year}-${pad(m)}-01`, b = lastDay(year, m);
    const future = a > today;
    const ent = future ? 0 : cases.filter((c) => recvIn(c, a, b)).length;
    const sai = future ? 0 : cases.filter((c) => closedIn(c, a, b)).length;
    const row = { m, rem, ent, sai, and: rem + ent - sai, projected: future };
    rem = row.and;
    return row;
  });
}

const riskSum = (cs: CaseRow[], f: (c: CaseRow) => number) => sum(cs.map(f));

/** 4.2 Quadro de contingência por prognóstico (no ano de referência, até o mês de corte). */
export function contingencyTable(cases: CaseRow[], year: number, month: number) {
  const iniD = lastDay(year - 1, 12), a = first(year), b = lastDay(year, month);
  const prognoses: Prognosis[] = [...PROGNOSES, 'none'];
  const line = (p: Prognosis | 'total') => {
    const match = (pr: Prognosis) => p === 'total' || pr === p;
    const ini = cases.filter((c) => openAt(c, iniD) && match(riskAt(c, iniD)?.prognosis ?? 'none'));
    const enc = cases.filter((c) => closedIn(c, a, b) && match(progNow(c)));
    const nov = cases.filter((c) => recvIn(c, a, b) && match(progNow(c)));
    const iniV = riskSum(ini, (c) => riskAt(c, iniD)?.total ?? 0), encV = riskSum(enc, riskNow), novV = riskSum(nov, riskNow);
    const pago = sum(enc.map((c) => c.paid));
    return {
      key: p, iniQ: ini.length, iniV, encQ: enc.length, encV, novQ: nov.length, novV,
      resQ: ini.length + nov.length - enc.length, resV: iniV + novV - encV,
      pago, pctGasto: ratio(pago, encV), economia: encV - pago,
    };
  };
  const lines = prognoses.map(line);
  const hasNone = lines[3].iniQ + lines[3].encQ + lines[3].novQ > 0;
  return { lines: lines.filter((l) => l.key !== 'none' || hasNone), total: line('total') };
}

/** 4.3 Metas de fechamento (estoque e novos) + valor pago, % de gasto e economia reais do ano. */
export function goals(cases: CaseRow[], year: number, month: number, goalStock: number, goalNew: number) {
  const iniD = lastDay(year - 1, 12), a = first(year), b = lastDay(year, month);
  const stock = cases.filter((c) => openAt(c, iniD));
  const stockClosed = stock.filter((c) => closedIn(c, a, b));
  const novos = cases.filter((c) => recvIn(c, a, b));
  const novosClosed = novos.filter((c) => closedIn(c, a, b));
  const enc = cases.filter((c) => closedIn(c, a, b));
  const pago = sum(enc.map((c) => c.paid)), encV = riskSum(enc, riskNow);
  return {
    stock: { saldo: stock.length, fechados: stockClosed.length, pct: ratio(stockClosed.length, stock.length), meta: goalStock },
    novos: { saldo: novos.length, fechados: novosClosed.length, pct: ratio(novosClosed.length, novos.length), meta: goalNew },
    pago, pctGasto: ratio(pago, encV), economia: encV - pago,
  };
}

/** 4.4 Comparativo anual (A-1 × A). */
export function annualComparison(cases: CaseRow[], year: number) {
  return [year - 1, year].map((y) => {
    const iniD = lastDay(y - 1, 12), a = first(y), b = lastDay(y, 12);
    const est = cases.filter((c) => openAt(c, iniD)), rec = cases.filter((c) => recvIn(c, a, b)), enc = cases.filter((c) => closedIn(c, a, b));
    const encV = riskSum(enc, riskNow), pago = sum(enc.map((c) => c.paid));
    return {
      year: y, estQ: est.length, estV: riskSum(est, (c) => riskAt(c, iniD)?.total ?? 0), recQ: rec.length, recV: riskSum(rec, riskNow),
      encQ: enc.length, encV, pago, economia: encV - pago, pctGasto: ratio(pago, encV),
    };
  });
}

/** 4.5 Comparativo mensal acumulado até o mês de corte, com a diferença de valor pago entre os anos. */
export function monthlyAccumulated(cases: CaseRow[], year: number, month: number) {
  const rows = [year - 1, year].map((y) => {
    const a = first(y), b = lastDay(y, month);
    const rec = cases.filter((c) => recvIn(c, a, b)), enc = cases.filter((c) => closedIn(c, a, b));
    const encV = riskSum(enc, riskNow), pago = sum(enc.map((c) => c.paid));
    return { year: y, recQ: rec.length, recV: riskSum(rec, riskNow), encQ: enc.length, encV, pago, pctGasto: ratio(pago, encV), economia: encV - pago };
  });
  const diff = rows[1].pago - rows[0].pago;
  return { rows, diffPago: diff, diffPct: variation(rows[1].pago, rows[0].pago) };
}

export type Diarias = Map<string, number>; // 'YYYY-MM' -> quantidade
const diariasIn = (d: Diarias | undefined, y: number, m1: number, m2: number) => {
  if (!d) return null;
  let found = false, tot = 0;
  for (let m = m1; m <= m2; m++) { const v = d.get(`${y}-${pad(m)}`); if (v !== undefined) { found = true; tot += v; } }
  return found ? tot : null;
};

/** 4.6 Aumento de processos / valor de risco / valor de contingência (Cível também traz as diárias). */
export function increase(cases: CaseRow[], year: number, month: number, scope: 'annual' | 'accumulated', diarias?: Diarias) {
  const m2 = scope === 'annual' ? 12 : month;
  const rows = [year - 1, year].map((y) => {
    const a = first(y), b = lastDay(y, m2);
    const rec = cases.filter((c) => recvIn(c, a, b));
    const open = cases.filter((c) => openAt(c, b));
    return { year: y, diarias: diariasIn(diarias, y, 1, m2), proc: rec.length, risk: riskSum(rec, riskNow), cont: riskSum(open, (c) => riskAt(c, b)?.total ?? 0) };
  });
  const [p, c] = rows;
  return { rows, pctDiarias: variation(c.diarias, p.diarias), pctProc: variation(c.proc, p.proc), pctRisk: variation(c.risk, p.risk), pctCont: variation(c.cont, p.cont) };
}

export type CauseYear = { qtyRec: number; risk: number; tmRisk: number | null; qtyClosed: number; paid: number; tmPaid: number | null };
const bySubject = (cs: CaseRow[]) => { const m = new Map<string, CaseRow[]>(); for (const c of cs) { const k = c.subject ?? 'Sem objeto'; (m.get(k) ?? m.set(k, []).get(k)!).push(c); } return m; };
const causeYear = (cs: CaseRow[], a: string, b: string): CauseYear => {
  const rec = cs.filter((c) => recvIn(c, a, b)), enc = cs.filter((c) => closedIn(c, a, b));
  const risk = riskSum(rec, riskNow), paid = sum(enc.map((c) => c.paid));
  return { qtyRec: rec.length, risk, tmRisk: ratio(risk, rec.length), qtyClosed: enc.length, paid, tmPaid: ratio(paid, enc.length) };
};

/** 4.5b Principais causas por ano (A-1 e A), ordenadas pela quantidade de recebidos; o top 8 vem marcado. Só Cível. */
export function causesByYear(cases: CaseRow[], year: number, top = 8) {
  const list = [...bySubject(cases)].map(([label, cs]) => ({ label, prev: causeYear(cs, first(year - 1), lastDay(year - 1, 12)), cur: causeYear(cs, first(year), lastDay(year, 12)) }))
    .filter((r) => r.prev.qtyRec + r.cur.qtyRec + r.prev.qtyClosed + r.cur.qtyClosed > 0)
    .sort((x, y) => y.cur.qtyRec - x.cur.qtyRec || y.prev.qtyRec - x.prev.qtyRec || x.label.localeCompare(y.label, 'pt-BR'));
  return list.map((r, i) => ({ ...r, top: i < top }));
}

/** 4.5b Principais causas por mês (acumulado até o mês de corte): todos os objetos. Só Cível. */
export function causesAccumulated(cases: CaseRow[], year: number, month: number) {
  return [...bySubject(cases)].map(([label, cs]) => {
    const prev = causeYear(cs, first(year - 1), lastDay(year - 1, month)), cur = causeYear(cs, first(year), lastDay(year, month));
    return { label, qtyPrev: prev.qtyRec, qty: cur.qtyRec, growth: variation(cur.qtyRec, prev.qtyRec), ...cur };
  }).filter((r) => r.qtyPrev + r.qty + r.qtyClosed > 0).sort((x, y) => y.qty - x.qty || y.qtyPrev - x.qtyPrev || x.label.localeCompare(y.label, 'pt-BR'));
}

/** 4.6b Ranking de pedidos trabalhistas (o campo é texto separado por "/", ";" ou quebra de linha); por ano de recebimento. */
export function claimsRanking(cases: CaseRow[], year: number) {
  const m = new Map<string, number>();
  for (const c of cases.filter((x) => recvIn(x, first(year), lastDay(year, 12)))) {
    const seen = new Set<string>();
    for (const raw of (c.claims ?? '').split(/[\/;\n]+/)) {
      const t = raw.trim().replace(/\s+/g, ' ');
      if (!t) continue;
      const k = t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
      if (!seen.has(k)) { seen.add(k); m.set(k, (m.get(k) ?? 0) + 1); }
    }
  }
  return [...m].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'pt-BR'));
}

/** 4.6b Ranking de lojas (centro de custo) por ano de recebimento, em três colunas: A-2, A-1 e A, com total. */
export function storeRanking(cases: CaseRow[], year: number) {
  return [year - 2, year - 1, year].map((y) => {
    const m = new Map<string, number>();
    for (const c of cases.filter((x) => recvIn(x, first(y), lastDay(y, 12)))) { const k = (c.store ?? '').trim().toUpperCase() || 'Sem loja'; m.set(k, (m.get(k) ?? 0) + 1); }
    const rows = [...m].map(([store, n]) => ({ store, n })).sort((a, b) => b.n - a.n || a.store.localeCompare(b.store, 'pt-BR'));
    return { year: y, rows, total: sum(rows.map((r) => r.n)) };
  });
}

/** 4.7 Consolidado Cível + Trabalhista. */
export function consolidated(civil: CaseRow[], labor: CaseRow[], year: number, month: number, goalStock: number, goalNew: number) {
  const g = [goals(civil, year, month, goalStock, goalNew), goals(labor, year, month, goalStock, goalNew)];
  const stock = { saldo: g[0].stock.saldo + g[1].stock.saldo, fechados: g[0].stock.fechados + g[1].stock.fechados };
  const novos = { saldo: g[0].novos.saldo + g[1].novos.saldo, fechados: g[0].novos.fechados + g[1].novos.fechados };
  const acc = [monthlyAccumulated(civil, year, month), monthlyAccumulated(labor, year, month)];
  const prev = acc[0].rows[0].pago + acc[1].rows[0].pago, cur = acc[0].rows[1].pago + acc[1].rows[1].pago;
  return {
    stock: { ...stock, pct: ratio(stock.fechados, stock.saldo), meta: goalStock },
    novos: { ...novos, pct: ratio(novos.fechados, novos.saldo), meta: goalNew },
    economia: g[0].economia + g[1].economia,
    pago: { prev, cur, diff: cur - prev, pct: variation(cur, prev) },
  };
}

export const PAYMENT_KINDS = [
  ['judgment', 'Condenação'], ['settlement', 'Acordo'], ['court_fees', 'Custas'], ['deposit', 'Depósitos'],
  ['attorney_fees', 'Honorários'], ['correspondent', 'Correspondente'], ['external_firm', 'Escritório externo'],
] as const;

/** Pagamentos discriminados por tipo (por data de pagamento): ano A-1 e A até o mês de corte, e mês a mês do ano A. */
export function paymentsByKind(payments: PaymentRow[], year: number, month: number) {
  const inR = (p: PaymentRow, a: string, b: string) => p.paidAt >= a && p.paidAt <= b;
  const rows = PAYMENT_KINDS.map(([kind, label]) => {
    const ps = payments.filter((p) => p.kind === kind);
    const prev = sum(ps.filter((p) => inR(p, first(year - 1), lastDay(year - 1, month))).map((p) => p.amount));
    const cur = sum(ps.filter((p) => inR(p, first(year), lastDay(year, month))).map((p) => p.amount));
    const months = Array.from({ length: 12 }, (_, i) => sum(ps.filter((p) => inR(p, `${year}-${pad(i + 1)}-01`, lastDay(year, i + 1))).map((p) => p.amount)));
    return { kind, label, prev, cur, diff: cur - prev, pct: variation(cur, prev), months };
  });
  const total = { kind: 'total', label: 'Total', prev: sum(rows.map((r) => r.prev)), cur: sum(rows.map((r) => r.cur)), months: Array.from({ length: 12 }, (_, i) => sum(rows.map((r) => r.months[i]))) };
  return { rows, total: { ...total, diff: total.cur - total.prev, pct: variation(total.cur, total.prev) } };
}
