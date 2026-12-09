import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

/** Botão "Buscar publicações no DJEN" da Triagem: 1 consulta por número, junta ao item o que faltava, completa só vazios. */
const NUM = '99900770020268210098';
const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const pub = (id: number, texto: string) => ({ id, numero_processo: NUM, data_disponibilizacao: '2026-12-01', tipoComunicacao: 'Intimação', nomeOrgao: '2º Juizado Especial Cível de Porto Alegre', siglaTribunal: 'TJRS', texto, link: '' });

async function limpa() {
  const { db } = await import('@/db');
  const { auditLog } = await import('@/db/schema');
  const { inboxItem } = await import('@/db/schema/inbox');
  for (const i of await db.select({ id: inboxItem.id }).from(inboxItem).where(eq(inboxItem.caseNumber, NUM))) await db.delete(auditLog).where(eq(auditLog.entityId, i.id));
  await db.delete(inboxItem).where(eq(inboxItem.caseNumber, NUM));
}
const novoItem = async (parsed: object = {}) => {
  const { db } = await import('@/db');
  const { inboxItem } = await import('@/db/schema/inbox');
  const [r] = await db.insert(inboxItem).values({ source: 'manual', caseNumber: NUM, parsed, status: 'new' }).returning();
  return r;
};
const ler = async (id: string) => {
  const { db } = await import('@/db');
  const { inboxItem } = await import('@/db/schema/inbox');
  const [r] = await db.select().from(inboxItem).where(eq(inboxItem.id, id));
  return r;
};
afterEach(limpa);
afterAll(async () => { await limpa(); await (await import('@/db')).pool.end(); });

describe('lookupDjenForInboxItem', () => {
  it('junta as publicações ao item (mesmo manual), completa vara/UF vazias, não duplica na 2ª vez e usa 1 requisição', async () => {
    const { lookupDjenForInboxItem } = await import('@/server/djen-lookup');
    const item = await novoItem({ plaintiff: 'Fulana' });
    let calls = 0; let url = '';
    const fetchFn = (async (u: string) => { calls++; url = String(u); return json({ items: [pub(1, 'Fica intimada para audiência de conciliação.'), pub(2, 'Juntada de petição da parte autora.')] }); }) as unknown as typeof fetch;

    const r = await lookupDjenForInboxItem(NUM, { fetchFn });
    expect(r).toMatchObject({ ok: true, found: 2, added: 2 });
    expect(calls).toBe(1);
    expect(url).toContain(`numeroProcesso=${NUM}`);
    const depois = await ler(item.id);
    expect((depois.payload as { publications: unknown[] }).publications).toHaveLength(2);
    expect(depois.parsed).toMatchObject({ plaintiff: 'Fulana', court: '2º Juizado Especial Cível de Porto Alegre', state: 'RS' });

    const r2 = await lookupDjenForInboxItem(NUM, { fetchFn });
    expect(r2).toMatchObject({ ok: true, found: 2, added: 0 });
    expect(((await ler(item.id)).payload as { publications: unknown[] }).publications).toHaveLength(2);
  });

  it('não sobrescreve vara/UF que a advogada já digitou', async () => {
    const { lookupDjenForInboxItem } = await import('@/server/djen-lookup');
    const item = await novoItem({ court: 'Vara digitada', state: 'SP' });
    const r = await lookupDjenForInboxItem(NUM, { fetchFn: (async () => json({ items: [pub(3, 'Texto qualquer da publicação.')] })) as unknown as typeof fetch });
    expect(r).toMatchObject({ ok: true, added: 1, filled: [] });
    expect((await ler(item.id)).parsed).toMatchObject({ court: 'Vara digitada', state: 'SP' });
  });

  it('nenhuma publicação: avisa sem alterar o item', async () => {
    const { lookupDjenForInboxItem } = await import('@/server/djen-lookup');
    const item = await novoItem({});
    const r = await lookupDjenForInboxItem(NUM, { fetchFn: (async () => json({ items: [] })) as unknown as typeof fetch });
    expect(r).toMatchObject({ ok: true, found: 0, added: 0, message: expect.stringContaining('Nenhuma publicação') });
    expect((await ler(item.id)).payload).toBeNull();
  });

  it('erros do DJEN viram mensagem clara, sem insistir (1 requisição) e sem mexer no item', async () => {
    const { lookupDjenForInboxItem } = await import('@/server/djen-lookup');
    const item = await novoItem({});
    for (const [status, texto] of [[403, '403'], [429, 'limite'], [503, '503']] as const) {
      let calls = 0;
      const r = await lookupDjenForInboxItem(NUM, { fetchFn: (async () => { calls++; return json({}, status); }) as unknown as typeof fetch });
      expect(r).toMatchObject({ ok: false, message: expect.stringContaining(texto) });
      expect(calls).toBe(1);
    }
    expect((await ler(item.id)).payload).toBeNull();
  });

  it('sem item aberto para o número: não consulta o DJEN', async () => {
    const { lookupDjenForInboxItem } = await import('@/server/djen-lookup');
    let calls = 0;
    const r = await lookupDjenForInboxItem(NUM, { fetchFn: (async () => { calls++; return json({ items: [] }); }) as unknown as typeof fetch });
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining('item aberto') });
    expect(calls).toBe(0);
  });
});
