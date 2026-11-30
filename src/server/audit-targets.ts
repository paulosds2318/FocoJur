import { inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { user } from '@/db/schema';
import { formatCaseNumber } from '@/lib/case-number';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Row = Record<string, string | null>;

/**
 * Nome legível do registro de cada linha da auditoria ("Gabrielle Vanessa (e-mail)", "0001234-56…", "Contestação · processo …"),
 * para dizer DE QUEM / DE QUÊ foi a alteração. Chave do mapa: `${entity}:${entityId}`.
 */
export async function resolveAuditTargets(rows: { entity: string; entityId: string | null; diff: unknown }[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const uuidsOf = (...entities: string[]) =>
    [...new Set(rows.filter((r) => entities.includes(r.entity) && r.entityId && UUID_RE.test(r.entityId)).map((r) => r.entityId!))];
  // ids validados como uuid acima, então a lista entra no SQL sem risco de injeção
  const arr = (a: string[]) => sql.raw(`array[${a.map((i) => `'${i}'`).join(',')}]::uuid[]`);
  const run = async (a: string[], make: (list: ReturnType<typeof arr>) => ReturnType<typeof sql>) =>
    (a.length ? ((await db.execute(make(arr(a)))).rows as Row[]) : []);

  const [cs, tk, mv, ib, lk, tm, ge, hd, bi, ds] = await Promise.all([
    run(uuidsOf('case', 'case_risk'), (l) => sql`select id::text, number from "case" where id = any(${l})`),
    run(uuidsOf('task'), (l) => sql`select t.id::text, t.title, c.number from task t left join "case" c on c.id = t.case_id where t.id = any(${l})`),
    run(uuidsOf('movement'), (l) => sql`select m.id::text, m.title, c.number from movement m left join "case" c on c.id = m.case_id where m.id = any(${l})`),
    run(uuidsOf('inbox_item'), (l) => sql`select id::text, case_number as number from inbox_item where id = any(${l})`),
    run(uuidsOf('lookup'), (l) => sql`select id::text, label from lookup where id = any(${l})`),
    run(uuidsOf('monitored_term', 'term_search'), (l) => sql`select id::text, term from monitored_term where id = any(${l})`),
    run(uuidsOf('group_entity'), (l) => sql`select id::text, company_name from group_entity where id = any(${l})`),
    run(uuidsOf('holiday'), (l) => sql`select id::text, description, date::text from holiday where id = any(${l})`),
    run(uuidsOf('base_import'), (l) => sql`select id::text, file_name from base_import where id = any(${l})`),
    run(uuidsOf('deadline_suggestion'), (l) => sql`select id::text, act_type from deadline_suggestion where id = any(${l})`),
  ]);
  const userIds = [...new Set(rows.filter((r) => r.entity === 'user' && r.entityId).map((r) => r.entityId!))];
  const us = userIds.length ? await db.select({ id: user.id, name: user.name, email: user.email }).from(user).where(inArray(user.id, userIds)) : [];

  const num = (n: string | null | undefined) => (n ? formatCaseNumber(n) : null);
  const put = (entity: string, id: string | null, text: string | null) => { if (id && text) out.set(`${entity}:${id}`, text); };
  for (const r of cs) { put('case', r.id, num(r.number)); put('case_risk', r.id, num(r.number)); }
  for (const r of tk) put('task', r.id, `${r.title}${r.number ? ` · processo ${num(r.number)}` : ''}`);
  for (const r of mv) put('movement', r.id, `${r.title ?? 'Alerta'}${r.number ? ` · processo ${num(r.number)}` : ''}`);
  for (const r of ib) put('inbox_item', r.id, r.number ? `processo ${num(r.number)}` : null);
  for (const r of lk) put('lookup', r.id, r.label);
  for (const r of tm) { put('monitored_term', r.id, r.term); put('term_search', r.id, r.term); }
  for (const r of ge) put('group_entity', r.id, r.company_name);
  for (const r of hd) put('holiday', r.id, `${r.description} (${r.date?.split('-').reverse().join('/')})`);
  for (const r of bi) put('base_import', r.id, r.file_name);
  for (const r of ds) put('deadline_suggestion', r.id, r.act_type);
  for (const u of us) put('user', u.id, `${u.name} (${u.email})`);

  // registro que não existe mais, ou id que não é uuid: usa o que o próprio diff guardou, ou o texto do id (e-mail da tentativa de login, nome do conector)
  for (const r of rows) {
    if (!r.entityId) continue;
    const key = `${r.entity}:${r.entityId}`;
    if (out.has(key)) continue;
    const d = (r.diff ?? {}) as { before?: Record<string, unknown>; after?: Record<string, unknown> } & Record<string, unknown>;
    const pick = (o?: Record<string, unknown>) =>
      o ? ([o.name, o.term, o.title, o.label, o.description, o.companyName, o.fileName, o.number].find((v) => typeof v === 'string' && v) as string | undefined) : undefined;
    const guess = pick(d.before) ?? pick(d.after);
    const legivel = r.entityId.includes('@') || ['connector', 'app_setting', 'name_decision'].includes(r.entity);
    if (guess) out.set(key, `${guess} (registro removido)`);
    else if (legivel && r.entityId.length < 80) out.set(key, r.entityId);
    else out.set(key, r.entity === 'user' ? '(usuário removido)' : '(registro removido)');
  }
  return out;
}
