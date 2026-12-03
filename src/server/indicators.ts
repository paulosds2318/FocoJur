import { inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { dailyRateMonth } from '@/db/schema/financial';
import { appSetting } from '@/db/schema/inbox';
import { audit } from '@/lib/audit';
import type { CaseRow, Diarias, PaymentRow, Prognosis } from '@/lib/indicators';

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];

export const GOAL_STOCK_KEY = 'meta_fechamento_estoque';
export const GOAL_NEW_KEY = 'meta_fechamento_novos';

/** Metas de fechamento em % (padrão 65 e 38, editáveis na tela de configuração do painel). */
export async function getGoals() {
  const r = await db.select().from(appSetting).where(inArray(appSetting.key, [GOAL_STOCK_KEY, GOAL_NEW_KEY]));
  const v = (k: string, d: number) => { const n = Number(r.find((x) => x.key === k)?.value); return Number.isFinite(n) && n > 0 && n <= 100 ? n : d; };
  return { stock: v(GOAL_STOCK_KEY, 65), novos: v(GOAL_NEW_KEY, 38) };
}

export async function setGoals(actorId: string, g: { stock: number; novos: number }) {
  for (const n of [g.stock, g.novos]) if (!Number.isFinite(n) || n <= 0 || n > 100) return { ok: false as const, error: 'Informe metas entre 1 e 100%.' };
  const before = await getGoals();
  for (const [key, value] of [[GOAL_STOCK_KEY, g.stock], [GOAL_NEW_KEY, g.novos]] as const) {
    await db.insert(appSetting).values({ key, value: String(value), updatedBy: actorId })
      .onConflictDoUpdate({ target: appSetting.key, set: { value: String(value), updatedBy: actorId, updatedAt: new Date() } });
  }
  await audit({ actorId, entity: 'app_setting', entityId: 'metas_fechamento', action: 'update', diff: { before, after: g } });
  return { ok: true as const };
}

export async function getDiarias(): Promise<Diarias> {
  const r = await db.select().from(dailyRateMonth);
  return new Map(r.map((x) => [`${x.year}-${String(x.month).padStart(2, '0')}`, x.quantity]));
}

export async function setDiarias(actorId: string, year: number, month: number, quantity: number | null) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) return { ok: false as const, error: 'Informe ano e mês válidos.' };
  if (quantity === null) {
    await db.delete(dailyRateMonth).where(sql`${dailyRateMonth.year} = ${year} and ${dailyRateMonth.month} = ${month}`);
  } else {
    if (!Number.isInteger(quantity) || quantity < 0) return { ok: false as const, error: 'A quantidade de diárias deve ser um número inteiro, zero ou maior.' };
    await db.insert(dailyRateMonth).values({ year, month, quantity, updatedBy: actorId })
      .onConflictDoUpdate({ target: [dailyRateMonth.year, dailyRateMonth.month], set: { quantity, updatedBy: actorId, updatedAt: new Date() } });
  }
  await audit({ actorId, entity: 'app_setting', entityId: `diarias:${year}-${month}`, action: 'update', diff: { after: { year, month, quantity } } });
  return { ok: true as const };
}

type Raw = { received: string | null; received_fallback: boolean; closed: string | null; subject: string | null; store: string | null; claims: string | null; risks: { at: string; prognosis: Prognosis | null; total: string | null }[] | null; paid: string };

/** Processos de uma carteira, prontos para os indicadores. Entrada = data de recebimento ou, na falta, a de criação (fuso de São Paulo). */
export async function loadCases(portfolio: 'civil' | 'labor'): Promise<{ cases: CaseRow[]; withoutReceived: number }> {
  const r = await rows<Raw>(sql`
    select to_char(coalesce(c.received_at, (c.created_at at time zone 'America/Sao_Paulo')::date), 'YYYY-MM-DD') as received,
      (c.received_at is null) as received_fallback,
      to_char(c.closed_at, 'YYYY-MM-DD') as closed,
      l.label as subject, c.cost_center as store,
      coalesce(nullif((select string_agg(pl.label, ' / ' order by pl.sort, pl.label) from case_labor_claim lc join lookup pl on pl.id = lc.claim_id where lc.case_id = c.id), ''), cl.claims) as claims,
      (select json_agg(json_build_object('at', to_char(k.reviewed_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), 'prognosis', k.prognosis, 'total', k.risk_total) order by k.reviewed_at)
         from case_risk k where k.case_id = c.id) as risks,
      coalesce((select sum(f.amount) from financial_entry f where f.case_id = c.id and f.deleted_at is null and f.paid_at is not null and f.kind in ('judgment', 'settlement')), 0) as paid
    from "case" c
    left join case_civil cc on cc.case_id = c.id
    left join lookup l on l.id = cc.subject_id
    left join case_labor cl on cl.case_id = c.id
    where c.deleted_at is null and c.portfolio = ${portfolio}`);
  return {
    withoutReceived: r.filter((x) => x.received_fallback).length,
    cases: r.map((x) => ({
      received: x.received, closed: x.closed, subject: portfolio === 'civil' ? x.subject : null, store: x.store, claims: x.claims,
      risks: (x.risks ?? []).map((k) => ({ at: k.at, prognosis: (k.prognosis ?? 'none') as Prognosis, total: Number(k.total ?? 0) })),
      paid: Number(x.paid),
    })),
  };
}

/** Lançamentos pagos (todos os tipos), por data de pagamento, para a visão discriminada. */
export async function loadPayments(portfolio: 'civil' | 'labor' | ''): Promise<PaymentRow[]> {
  const r = await rows<{ kind: string; amount: string; paid_at: string }>(sql`
    select f.kind, f.amount, to_char(f.paid_at, 'YYYY-MM-DD') as paid_at
    from financial_entry f join "case" c on c.id = f.case_id
    where f.deleted_at is null and f.paid_at is not null and c.deleted_at is null
      ${portfolio ? sql`and c.portfolio = ${portfolio}` : sql`and c.portfolio in ('civil', 'labor')`}`);
  return r.map((x) => ({ kind: x.kind, amount: Number(x.amount), paidAt: x.paid_at }));
}

