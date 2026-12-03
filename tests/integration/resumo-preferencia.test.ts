import 'dotenv/config';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/** O resumo diário de prazos respeita a preferência de cada pessoa (Minha conta). */
const sent: string[] = [];
vi.mock('@/lib/mail', async (orig) => ({ ...(await orig<typeof import('@/lib/mail')>()), sendMail: async (to: string | string[]) => { sent.push(String(to)); } }));

const TAG = 'TESTE-RESUMO';
const DAY = '2030-06-12'; // quarta-feira, sem feriado nacional
const EMAIL = 'resumo-teste@focojur.local';
let userId = '';

async function limpa() {
  const { db } = await import('@/db');
  const { user, userPreference } = await import('@/db/schema');
  const { task } = await import('@/db/schema/task');
  await db.delete(task).where(like(task.title, `${TAG}%`));
  const [u] = await db.select().from(user).where(eq(user.email, EMAIL));
  if (u) { await db.delete(userPreference).where(eq(userPreference.userId, u.id)); await db.delete(user).where(eq(user.id, u.id)); }
}

beforeAll(async () => {
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  const { task, taskAssignee } = await import('@/db/schema/task');
  await limpa();
  userId = crypto.randomUUID();
  await db.insert(user).values({ id: userId, name: 'Teste Resumo', email: EMAIL, emailVerified: true, role: 'lawyer', mustChangePassword: false });
  const [t] = await db.insert(task).values({ title: `${TAG} prazo`, dueDate: DAY }).returning({ id: task.id });
  await db.insert(taskAssignee).values({ taskId: t.id, userId });
});
afterAll(limpa);

describe('resumo diário × preferência', () => {
  it('por padrão a pessoa recebe', async () => {
    sent.length = 0;
    const { sendDailyDeadlineDigest } = await import('@/server/digest');
    await sendDailyDeadlineDigest(new Date(`${DAY}T15:00:00Z`));
    expect(sent).toContain(EMAIL);
  });

  it('desligado em Minha conta, não recebe; ligado de novo, volta', async () => {
    const { db } = await import('@/db');
    const { userPreference } = await import('@/db/schema');
    const { sendDailyDeadlineDigest } = await import('@/server/digest');
    const { getDailyDigest } = await import('@/server/account');
    expect(await getDailyDigest(userId)).toBe(true);
    await db.insert(userPreference).values({ userId, dailyDigest: false });
    expect(await getDailyDigest(userId)).toBe(false);
    sent.length = 0;
    await sendDailyDeadlineDigest(new Date(`${DAY}T15:00:00Z`));
    expect(sent).not.toContain(EMAIL);
    await db.update(userPreference).set({ dailyDigest: true }).where(eq(userPreference.userId, userId));
    sent.length = 0;
    await sendDailyDeadlineDigest(new Date(`${DAY}T15:00:00Z`));
    expect(sent).toContain(EMAIL);
  });
});
