import { sql } from 'drizzle-orm';

/**
 * Carteira parada (decisão do Jurídico, 03/12/2026): processo em andamento sem nenhuma movimentação há mais de 30 dias corridos, igual para
 * todas as carteiras. Ficam de fora os que estão aguardando sentença (situação "Aguardando sentença" ou "Concluso para sentença"), porque
 * nesses a espera é normal. Uma regra só, usada pelo painel, pelo filtro e selo da lista e pelo lembrete.
 */
export const STALE_DAYS = 30;

/** Condição SQL (booleana) para a tabela "case" com o apelido informado (ex.: `c` ou `"case"`). */
export const staleSql = (alias: string) => {
  const a = sql.raw(alias);
  return sql`(${a}.closed_at is null and ${a}.deleted_at is null
    and coalesce(${a}.last_movement_at, ${a}.created_at) < now() - make_interval(days => ${STALE_DAYS})
    and not exists (select 1 from lookup s where s.id = ${a}.status_id and (s.label ilike 'aguardando senten%' or s.label ilike 'concluso p%senten%')))`;
};
