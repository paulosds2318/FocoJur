import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { inboxItem } from '@/db/schema/inbox';
import { markAccepted, runAiTask } from '@/lib/ai';
import { audit } from '@/lib/audit';
import { optionLines } from '@/lib/ai/options';
import { extractContractCodes } from '@/lib/case-number';
import { getInboxItem, type Parsed, type Publication } from './inbox';
import { lookupDjenForInboxItem } from './djen-lookup';
import { getLookups } from './lookups';

/** Sugestões da IA gravadas no item da caixa (em `parsed.ai`); só viram campo do processo quando a advogada aceita. */
export type AiSuggestions = {
  portfolio: 'civil' | 'labor' | 'procon' | null;
  subject: string | null; // rótulo da lista oficial
  claim: string | null;
  prognosis: 'probable' | 'possible' | 'remote' | null;
  rationale: string;
  confidence?: number | null;
  missing?: string[];
  laborClaims?: string[]; // pedidos trabalhistas (rótulos), só informativo: a ficha trabalhista os recebe depois
  contracts: string[];
  classificationCallId?: string;
  contractCallId?: string;
  decision?: 'accepted' | 'rejected';
};

export type ParsedWithAi = Parsed & { ai?: AiSuggestions };

const pubsOf = (payload: unknown) => ((payload ?? {}) as { publications?: Publication[] }).publications ?? [];

/** Núcleo do texto: o que identifica o processo. Se for muito curto, não há o que analisar. */
const coreText = (p: ParsedWithAi) => [p.details, p.plaintiff && `Demandante: ${p.plaintiff}`, p.court && `Vara: ${p.court}`, p.subject && `Objeto informado: ${p.subject}`].filter(Boolean).join('\n');

/** Tudo o que o sistema sabe do processo, para a IA: capa, valor, datas e as publicações do diário (as 5 mais recentes). */
export function sourceText(p: ParsedWithAi, pubs: Publication[] = []) {
  const money = typeof p.claimValue === 'number' ? `Valor da causa: R$ ${p.claimValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : null;
  const head = [
    coreText(p), p.state && `UF: ${p.state}`, p.city && `Cidade: ${p.city}`, money, p.distributedAt && `Distribuído em: ${p.distributedAt}`,
    p.claim && `Pedido informado: ${p.claim}`, p.contracts?.length ? `Contratos citados: ${p.contracts.join(', ')}` : null, p.obtainedBy && `Origem: ${p.obtainedBy}`,
  ].filter(Boolean).join('\n');
  const recent = [...pubs].sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 5)
    .map((x) => `Publicação de ${x.data}${x.tipo ? ` (${x.tipo})` : ''}${x.orgao ? `, ${x.orgao}` : ''}:\n${(x.texto ?? '').replace(/\s+/g, ' ').slice(0, 1500)}`);
  return [head, ...recent].join('\n\n').slice(0, 9000);
}

// o DJEN pede ~1 requisição a cada 1,5 s: consultas feitas pela análise (inclusive em lote) entram numa fila única
let djenTail: Promise<unknown> = Promise.resolve();
function djenGate<T>(fn: () => Promise<T>): Promise<T> {
  const run = djenTail.then(() => fn());
  djenTail = run.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, 1500)));
  return run;
}

type Opt = { code: string; label: string; description?: string | null };

/** Prompt da classificação: opções das listas oficiais com a descrição de cada uma (quando houver) + texto do processo. */
export function buildClassificationPrompt(lk: { subject: Opt[]; claim: Opt[]; labor_claim?: Opt[] }, text: string) {
  const labor = lk.labor_claim?.length ? `\nPedidos trabalhistas (só carteira labor):\n${optionLines(lk.labor_claim)}` : '';
  return `Listas oficiais. Escolha SOMENTE entre os códigos listados (use null quando nenhuma opção servir). Leia a descrição de cada opção: ela diz quando usá-la.\nObjeto:\n${optionLines(lk.subject)}\nPedido:\n${optionLines(lk.claim)}${labor}\n\nTexto do processo:\n${text}`;
}

/**
 * RF-13: sugere objeto, pedido, prognóstico (classificação) e contrato (extração) a partir do texto do item.
 * O contrato passa pelo regex da regra 7 depois da IA. A IA usa só os códigos das listas oficiais.
 */
export async function suggestForItem(actorId: string, itemId: string, fetchFn?: typeof fetch, opts: { lookupDjen?: boolean; djenFetchFn?: typeof fetch } = {}) {
  let item = await getInboxItem(itemId);
  if (!item) return { ok: false as const, error: 'Item não encontrado.' };
  let p = (item.parsed ?? {}) as ParsedWithAi;
  if (coreText(p).trim().length < 20) return { ok: false as const, error: 'Sem texto suficiente neste item (detalhamento vazio). Preencha ou espere o robô trazer os dados da capa.' };

  // sem nenhuma publicação no item, procura no DJEN pelo número antes de analisar (1 consulta, sem insistir; falha não impede a análise).
  // Em teste (fetchFn simulado) não consulta, a menos que se peça.
  if (!pubsOf(item.payload).length && item.caseNumber && (opts.lookupDjen ?? fetchFn === undefined)) {
    await djenGate(() => lookupDjenForInboxItem(item!.caseNumber!, { actorId, fetchFn: opts.djenFetchFn })).catch(() => undefined);
    item = (await getInboxItem(itemId)) ?? item;
    p = (item.parsed ?? {}) as ParsedWithAi;
  }
  const text = sourceText(p, pubsOf(item.payload)).trim();

  const lk = await getLookups(['subject', 'claim', 'labor_claim']);
  const prompt = buildClassificationPrompt(lk, text);

  const [cls, con] = await Promise.all([
    runAiTask('intake_classification', prompt, { userId: actorId, fetchFn }),
    runAiTask('contract_extraction', text, { userId: actorId, fetchFn }),
  ]);
  if (!cls.ok && !con.ok) return { ok: false as const, error: cls.error };

  const byCode = (rows: { code: string; label: string }[], code: string | null) => rows.find((r) => r.code === code)?.label ?? null;
  // regra 7: o regex confirma o formato; códigos fora do padrão são descartados
  const fromAi = con.ok ? con.output.contractCodes.map((c) => c.toUpperCase().trim()) : [];
  const contracts = [...new Set([...extractContractCodes(fromAi.join(' ')), ...extractContractCodes(text.toUpperCase())])];

  const ai: AiSuggestions = {
    portfolio: cls.ok ? cls.output.portfolio : null,
    subject: cls.ok ? byCode(lk.subject, cls.output.subjectCode) : null,
    claim: cls.ok ? byCode(lk.claim, cls.output.claimCode) : null,
    prognosis: cls.ok ? cls.output.prognosis : null,
    rationale: cls.ok ? cls.output.rationale : '',
    confidence: cls.ok ? (cls.output.confidence ?? null) : null,
    laborClaims: cls.ok ? (cls.output.laborClaimCodes ?? []).map((c) => byCode(lk.labor_claim, c)).filter((x): x is string => !!x) : [],
    missing: cls.ok ? (cls.output.missing ?? []).filter(Boolean).slice(0, 5) : [],
    contracts,
    classificationCallId: cls.ok ? cls.aiCallId : undefined,
    contractCallId: con.ok ? con.aiCallId : undefined,
  };
  await db.update(inboxItem).set({ parsed: { ...p, ai }, status: item.status === 'new' ? 'in_review' : item.status }).where(eq(inboxItem.id, itemId));
  // nova sugestão no lugar de uma recusada: fica registrado que foi pedida de novo
  if (p.ai) await audit({ actorId, entity: 'inbox_item', entityId: itemId, action: 'ai_regenerate', diff: { replaced: { decision: p.ai.decision ?? null } } });
  return { ok: true as const };
}

/** Apaga do item uma sugestão já recusada (o registro da recusa e o custo da chamada ficam na Auditoria e nos Custos de IA). */
export async function deleteRejectedSuggestions(actorId: string, itemId: string) {
  const item = await getInboxItem(itemId);
  const p = (item?.parsed ?? {}) as ParsedWithAi;
  if (!item || p.ai?.decision !== 'rejected') return { ok: false as const, error: 'Só dá para excluir uma sugestão já recusada.' };
  const { ai, ...rest } = p;
  // "Em revisão" só vem de ter pedido a sugestão: sem ela e sem outra ação, o item volta a "Novo"
  await db.update(inboxItem).set({ parsed: rest, status: item.status === 'in_review' ? 'new' : item.status }).where(eq(inboxItem.id, itemId));
  await audit({ actorId, entity: 'inbox_item', entityId: itemId, action: 'ai_delete', diff: { deleted: { portfolio: ai.portfolio, subject: ai.subject, claim: ai.claim, prognosis: ai.prognosis, contracts: ai.contracts } } });
  return { ok: true as const };
}

/**
 * "Aceitar sugestões" preenche os campos do painel; recusar descarta. Em ambos os casos a decisão é auditada
 * e alimenta a taxa de aceite por modelo (`ai_call.accepted`).
 */
export async function decideSuggestions(actorId: string, itemId: string, accept: boolean) {
  const item = await getInboxItem(itemId);
  const p = (item?.parsed ?? {}) as ParsedWithAi;
  if (!item || !p.ai || p.ai.decision) return { ok: false as const, error: 'Não há sugestão pendente neste item.' };
  const ai = p.ai;
  const next: ParsedWithAi = accept
    ? {
        ...p,
        portfolio: ai.portfolio ?? p.portfolio,
        subject: ai.subject ?? p.subject,
        claim: ai.claim ?? p.claim,
        prognosis: ai.prognosis ?? p.prognosis,
        contracts: ai.contracts.length ? ai.contracts : p.contracts,
        ai: { ...ai, decision: 'accepted' },
      }
    : { ...p, ai: { ...ai, decision: 'rejected' } };
  await db.update(inboxItem).set({ parsed: next }).where(eq(inboxItem.id, itemId));
  for (const id of [ai.classificationCallId, ai.contractCallId]) if (id) await markAccepted(id, accept);
  await audit({ actorId, entity: 'inbox_item', entityId: itemId, action: accept ? 'ai_accept' : 'ai_reject', diff: { suggestions: { portfolio: ai.portfolio, subject: ai.subject, claim: ai.claim, prognosis: ai.prognosis, contracts: ai.contracts } } });
  return { ok: true as const };
}

/** Máximo de processos por análise em lote: mantém a rodada dentro do tempo da Vercel (300 s) e o gasto previsível. */
export const AI_BATCH_MAX = 20;

/**
 * Análise em massa (Triagem): pede as sugestões da IA para vários itens de uma vez, 4 por vez.
 * Pula quem já tem sugestão pendente ou aceita (a recusada pode ser refeita). Nada é aplicado: cada sugestão continua
 * esperando o aceite da advogada no item, como no pedido individual.
 */
export async function suggestBatch(actorId: string, itemIds: string[], fetchFn?: typeof fetch) {
  const ids = [...new Set(itemIds.filter(Boolean))];
  const chosen = ids.slice(0, AI_BATCH_MAX);
  const stats = { done: 0, skipped: 0, noText: 0, failed: 0, notSent: ids.length - chosen.length };
  let next = 0;
  const worker = async () => {
    while (next < chosen.length) {
      const id = chosen[next++];
      const item = await getInboxItem(id);
      const ai = ((item?.parsed ?? {}) as ParsedWithAi).ai;
      if (ai && ai.decision !== 'rejected') { stats.skipped++; continue; }
      const r = await suggestForItem(actorId, id, fetchFn);
      if (r.ok) stats.done++;
      else if (r.error.startsWith('Sem texto suficiente')) stats.noText++;
      else stats.failed++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, chosen.length) }, worker));
  await audit({ actorId, entity: 'inbox_item', entityId: 'lote', action: 'ai_batch', diff: { requested: ids.length, ...stats } });
  return stats;
}
