import 'dotenv/config';
import { and, eq, isNull, or } from 'drizzle-orm';

/** Cria o admin inicial (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). A senha vira temporária: troca no primeiro acesso. */
async function main() {
  const { db, pool } = await import('../index');
  const { user, account } = await import('../schema');
  const { auth } = await import('../../lib/auth');
  const { tempPasswordExpiry } = await import('../../lib/auth/password');

  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@focojur.local').toLowerCase();
  const isProd = process.env.NODE_ENV === 'production';
  const DEV_PASSWORD = 'Trocar12345';
  if (isProd && (!process.env.SEED_ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD === DEV_PASSWORD)) {
    throw new Error('Em produção, defina SEED_ADMIN_PASSWORD com uma senha própria (a senha padrão de desenvolvimento não é permitida).');
  }
  const password = process.env.SEED_ADMIN_PASSWORD ?? DEV_PASSWORD;
  const [exists] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (exists) {
    console.log(`Admin ${email} já existe.`);
  } else {
    const ctx = await auth.$context;
    const id = crypto.randomUUID();
    await db.insert(user).values({
      id,
      name: 'Administrador',
      email,
      emailVerified: true,
      role: 'admin',
      isMaster: true, // o admin inicial é a conta mestre
      mustChangePassword: true,
      tempPasswordExpiresAt: tempPasswordExpiry(),
    });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: 'credential',
      userId: id,
      password: await ctx.password.hash(password),
    });
    // em produção o log vai para o CloudWatch: nunca imprimir a senha lá
    console.log(isProd ? `Admin criado: ${email} (troca obrigatória no primeiro acesso)` : `Admin criado: ${email} / ${password} (troca obrigatória no primeiro acesso)`);
  }

  // listas oficiais iniciais (idempotente: só insere o que falta)
  const { lookup } = await import('../schema/lookups');
  const { LOOKUP_SEED, slug } = await import('./lookups-data');
  const existing = await db.select({ type: lookup.type, code: lookup.code }).from(lookup);
  const have = new Set(existing.map((l) => `${l.type}:${l.code}`));
  const rows = Object.entries(LOOKUP_SEED).flatMap(([type, labels]) =>
    labels
      .map((label, i) => ({ type: type as keyof typeof LOOKUP_SEED, code: slug(label), label, sort: i }))
      .filter((r) => !have.has(`${r.type}:${r.code}`)),
  );
  if (rows.length) await db.insert(lookup).values(rows);
  console.log(`Listas oficiais: ${rows.length} itens novos.`);
  // descrição padrão das listas oficiais: só onde ainda está em branco, nunca sobrescreve o que o Jurídico escreveu
  const { LOOKUP_DESCRIPTIONS } = await import('./lookups-descricoes');
  let described = 0;
  for (const [type, byLabel] of Object.entries(LOOKUP_DESCRIPTIONS)) {
    for (const [label, description] of Object.entries(byLabel)) {
      const done = await db.update(lookup).set({ description }).where(and(eq(lookup.type, type as keyof typeof LOOKUP_SEED), eq(lookup.label, label), or(isNull(lookup.description), eq(lookup.description, '')))).returning({ id: lookup.id });
      described += done.length;
    }
  }
  console.log(`Descrições das listas oficiais: ${described} preenchidas.`);

  // feriados nacionais (idempotente)
  const { holiday } = await import('../schema/task');
  const { NATIONAL_HOLIDAYS, FORENSIC_RECESS } = await import('./holidays-data');
  const haveH = new Set((await db.select({ d: holiday.date }).from(holiday).where(eq(holiday.scope, 'national'))).map((h) => h.d));
  const newH = [...NATIONAL_HOLIDAYS, ...FORENSIC_RECESS].filter(([d], i, all) => !haveH.has(d) && all.findIndex(([x]) => x === d) === i).map(([date, description]) => ({ date, scope: 'national' as const, description }));
  if (newH.length) await db.insert(holiday).values(newH);
  console.log(`Feriados nacionais: ${newH.length} novos.`);

  // lojas/CNPJs e termos de busca do grupo Foco: só na primeira vez (depois o admin gerencia em Administração > Monitoramento)
  const { groupEntity, monitoredTerm } = await import('../schema/inbox');
  const { FOCO_ALUGUEL, FOCO_SEMINOVOS, FOCO_NOMES, FOCO_ADVOGADOS } = await import('./termos-foco');
  const digits = (s: string) => s.replace(/\D/g, '');
  if ((await db.select({ id: groupEntity.id }).from(groupEntity).limit(1)).length === 0) {
    await db.insert(groupEntity).values([
      ...FOCO_ALUGUEL.map(([c, label]) => ({ cnpj: digits(c), label, companyName: 'FOCO ALUGUEL DE CARROS S/A' })),
      ...FOCO_SEMINOVOS.map(([c, label]) => ({ cnpj: digits(c), label, companyName: 'FOCO SEMINOVOS LTDA' })),
    ]);
    console.log('Lojas do grupo cadastradas.');
  }
  if ((await db.select({ id: monitoredTerm.id }).from(monitoredTerm).limit(1)).length === 0) {
    await db.insert(monitoredTerm).values([
      ...FOCO_NOMES.map((n) => ({ term: n.term, kind: 'name' as const, document: n.document })),
      ...FOCO_ADVOGADOS,
    ]);
    console.log('Termos de busca padrão cadastrados.');
  }
  // modelo de IA padrão em todas as tarefas: só onde ainda não há configuração (o admin troca em Administração > Modelos de IA)
  const { aiTaskConfig, AI_TASKS, DEFAULT_AI_MODEL } = await import('../schema/ai');
  const aiRows = await db.insert(aiTaskConfig).values(AI_TASKS.map((task) => ({ task, primaryModel: DEFAULT_AI_MODEL }))).onConflictDoNothing().returning({ t: aiTaskConfig.task });
  console.log(`Modelo de IA padrão (${DEFAULT_AI_MODEL}): ${aiRows.length} tarefas configuradas.`);
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
