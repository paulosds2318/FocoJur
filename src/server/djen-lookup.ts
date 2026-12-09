import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { inboxItem } from '@/db/schema/inbox';
import { audit } from '@/lib/audit';
import { normalizeCaseNumber } from '@/lib/case-number';
import { fetchDjenByNumber, publicationFromItem } from '@/lib/connectors/djen';
import { uniquePublications, type Parsed, type Publication } from './inbox';

/**
 * Botão "Buscar publicações" da Triagem: consulta o DJEN pelo NÚMERO do processo (últimos 90 dias, 1 requisição) e anexa ao
 * item aberto as publicações que ainda não estavam nele. Completa vara e UF só se estiverem vazias; nada digitado é alterado.
 */
export async function lookupDjenForInboxItem(caseNumber: string, opts: { actorId?: string | null; fetchFn?: typeof fetch; days?: number; now?: Date } = {}) {
  const n = normalizeCaseNumber(caseNumber);
  if (n.length < 5) return { ok: false as const, message: 'Número do processo inválido.' };
  const [item] = await db.select().from(inboxItem)
    .where(and(eq(inboxItem.caseNumber, n), inArray(inboxItem.status, ['new', 'in_review', 'possible_duplicate'])))
    .orderBy(desc(inboxItem.capturedAt)).limit(1);
  if (!item) return { ok: false as const, message: 'Não há item aberto na caixa de entrada para este número.' };

  const r = await fetchDjenByNumber(n, { fetchFn: opts.fetchFn, days: opts.days, now: opts.now });
  if (!r.ok) return { ok: false as const, message: r.message };
  const pubs = r.items.map(publicationFromItem).filter((p) => p.id);
  if (!pubs.length) return { ok: true as const, found: 0, added: 0, filled: [] as string[], message: 'Nenhuma publicação deste processo no DJEN nos últimos 90 dias.' };

  // junta as publicações ao item (qualquer origem: manual, planilha, DJEN ou Projuris); a deduplicação é do próprio helper da caixa
  const cur0 = (item.payload ?? {}) as { publications?: Publication[] };
  const antes = cur0.publications ?? [];
  const todas = uniquePublications([...antes, ...pubs.map(({ id, data, tipo, orgao, texto, link }) => ({ id, data, tipo, orgao, texto, link }))]);
  const added = Math.max(0, todas.length - antes.length);
  if (added) await db.update(inboxItem).set({ payload: { ...cur0, publications: todas } }).where(eq(inboxItem.id, item.id));

  // completa só o que estiver vazio, com o que o próprio diário informa
  const cur = (item.parsed ?? {}) as Parsed;
  const next: Parsed = { ...cur };
  const filled: string[] = [];
  const first = pubs.find((p) => p.orgao) ?? pubs[0];
  if (!cur.court && first.orgao) { next.court = first.orgao; filled.push('vara/órgão'); }
  if (!cur.state && first.estado) { next.state = first.estado; filled.push('UF'); }
  if (filled.length) await db.update(inboxItem).set({ parsed: next }).where(eq(inboxItem.id, item.id));
  if (added || filled.length) await audit({ actorId: opts.actorId ?? null, entity: 'inbox_item', entityId: item.id, action: 'update', diff: { source: 'djen_lookup', publicationsAdded: added, filled } });

  const partes = [
    added ? `${added} publicação(ões) nova(s) adicionada(s) ao item` : 'nenhuma publicação nova (as encontradas já estavam no item)',
    filled.length ? `completado: ${filled.join(', ')}` : '',
  ].filter(Boolean).join('; ');
  return {
    ok: true as const, found: pubs.length, added, filled,
    message: `${pubs.length} publicação(ões) encontrada(s) no DJEN${r.truncated ? ' (mostrando as 100 mais recentes)' : ''}: ${partes}.`,
  };
}
