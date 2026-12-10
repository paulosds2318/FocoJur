import 'dotenv/config';
import pg from 'pg';

/**
 * Limpeza ao fim dos testes de tela. Eles criam processos de cadastro manual e tarefas "Tarefa e2e…"/"Tarefa editável…" e,
 * sem isto, esses dados se acumulavam no banco de testes. Apaga SÓ o que foi criado depois do início da rodada
 * (global-setup.ts): processos manuais (com tarefas, partes, risco, financeiro etc.), itens manuais da Caixa de entrada e tarefas de teste pelo título.
 * Nunca toca em processo de DJEN/Projuris nem em dado anterior à rodada. `E2E_KEEP_DATA=1` desliga a limpeza.
 */
const DEPENDENTS = ['case_civil', 'case_labor', 'case_labor_claim', 'case_party', 'case_procon', 'case_risk', 'rental_link', 'financial_entry', 'ai_call'];

export default async function globalTeardown() {
  const since = process.env.E2E_RUN_STARTED_AT;
  if (process.env.E2E_KEEP_DATA === '1' || !since || !process.env.DATABASE_URL) return;
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    await c.query('BEGIN');
    const cases = (await c.query(`select id from "case" where source = 'manual' and deleted_at is null and created_at >= $1`, [since])).rows.map((r) => r.id);
    // movimentos ligados indicam dado que não é só de teste: nesse caso não apaga os processos, só as tarefas por título
    const withMov = cases.length ? (await c.query('select 1 from movement where case_id = any($1) limit 1', [cases])).rowCount : 0;
    const caseIds = withMov ? [] : cases;
    const tasks = (await c.query(
      `select id from task where created_at >= $1 and (title like 'Tarefa e2e %' or title like 'Tarefa editável %' or case_id = any($2))`,
      [since, caseIds],
    )).rows.map((r) => r.id);
    if (tasks.length) {
      await c.query('delete from task_assignee where task_id = any($1)', [tasks]);
      await c.query('delete from task where id = any($1)', [tasks]);
    }
    if (caseIds.length) {
      await c.query('update inbox_item set duplicate_of = null where duplicate_of = any($1)', [caseIds]);
      await c.query('delete from inbox_item where case_id = any($1)', [caseIds]);
      for (const t of DEPENDENTS) await c.query(`delete from ${t} where case_id = any($1)`, [caseIds]);
      await c.query('delete from "case" where id = any($1)', [caseIds]);
    }
    // itens de cadastro manual na Caixa de entrada criados na rodada (os testes de tela os geram com número fictício)
    const inbox = (await c.query(`delete from inbox_item where source = 'manual' and created_at >= $1`, [since])).rowCount;
    await c.query('COMMIT');
    console.log(`[limpeza e2e] apagados: ${caseIds.length} processos manuais, ${tasks.length} tarefas de teste e ${inbox} itens manuais da Caixa de entrada`);
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    console.warn('[limpeza e2e] falhou e foi desfeita:', e instanceof Error ? e.message : e);
  } finally {
    await c.end();
  }
}
