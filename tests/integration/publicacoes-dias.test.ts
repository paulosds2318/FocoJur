import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Publicações: filtro "últimos N dias" (pela data de publicação) e tour de boas-vindas por pessoa. */
const TAG = 'TESTE-DIAS';
const NUMS = { hoje: '99860000000000000011', cinco: '99860000000000000012', quarenta: '99860000000000000013' };
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000);
const EMAIL = 'tour-teste@focojur.local';

async function limpa() {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  const { movement } = await import('@/db/schema/movement');
  const { user, userPreference } = await import('@/db/schema');
  await db.delete(movement).where(like(movement.externalId, `${TAG}%`));
  for (const n of Object.values(NUMS)) await db.delete(cases).where(eq(cases.number, n));
  const [u] = await db.select().from(user).where(eq(user.email, EMAIL));
  if (u) { await db.delete(userPreference).where(eq(userPreference.userId, u.id)); await db.delete(user).where(eq(user.id, u.id)); }
}
beforeAll(limpa);
afterAll(limpa);

describe('Publicações: filtro por dias', () => {
  it('hoje, 7 e 30 dias separam as publicações pela data em que saíram', async () => {
    const { db } = await import('@/db');
    const { cases } = await import('@/db/schema/case');
    const { ingestMovement } = await import('@/server/movements');
    const { listAlerts } = await import('@/server/alerts');
    for (const n of Object.values(NUMS)) await db.insert(cases).values({ number: n, portfolio: 'civil', monitoring: true, state: 'ZZ' });
    const mk = (k: keyof typeof NUMS, at: Date, text: string) => ingestMovement({ source: 'djen', caseNumber: NUMS[k], externalId: `${TAG}-${k}`, occurredAt: at, rawText: text });
    await mk('hoje', new Date(), 'Intimação de hoje para manifestação sobre o laudo apresentado.');
    await mk('cinco', daysAgo(5), 'Despacho de cinco dias atrás determinando a juntada de documentos.');
    await mk('quarenta', daysAgo(40), 'Decisão antiga de quarenta dias atrás sobre a gratuidade da justiça.');

    // UF fictícia só destes processos: a lista traz apenas eles, sem varrer o banco todo
    const nums = async (days?: number) => (await listAlerts({ view: 'all', state: 'ZZ', days }, { page: 1 })).rows.map((r) => r.caseNumber ?? '').sort();
    expect(await nums(1)).toEqual([NUMS.hoje]);
    expect(await nums(7)).toEqual([NUMS.hoje, NUMS.cinco].sort());
    expect(await nums(30)).toEqual([NUMS.hoje, NUMS.cinco].sort());
    expect(await nums(90)).toEqual(Object.values(NUMS).sort());
    expect(await nums(undefined)).toEqual(Object.values(NUMS).sort());
  });
});

describe('Tour de boas-vindas', () => {
  it('começa como não visto e fica visto depois que a pessoa conclui', async () => {
    const { db } = await import('@/db');
    const { user, userPreference } = await import('@/db/schema');
    const { getOnboardingDone, getDailyDigest } = await import('@/server/account');
    const id = crypto.randomUUID();
    await db.insert(user).values({ id, name: 'Teste Tour', email: EMAIL, emailVerified: true, role: 'lawyer', mustChangePassword: false });
    expect(await getOnboardingDone(id)).toBe(false);
    await db.insert(userPreference).values({ userId: id, onboardingDoneAt: new Date() });
    expect(await getOnboardingDone(id)).toBe(true);
    expect(await getDailyDigest(id)).toBe(true); // concluir o tour não mexe no resumo diário
  });
});
