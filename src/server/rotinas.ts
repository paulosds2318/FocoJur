/**
 * Rotinas agendadas (digest, PTAX, catálogo de IA, orçamento, conectores). Um só lugar, usado por dois chamadores:
 * - a rota /api/cron/[job] (Vercel, limite de 300 s por chamada): digest, ptax, model-catalog, budget-check;
 * - scripts/rotina.ts, que roda direto no GitHub Actions (até 6 h): datajud, projuris e domicilio. O DJEN NÃO roda no Actions:
 *   a API do CNJ responde 403 para os endereços do GitHub (fora do Brasil); ele fica na Vercel (região gru1, São Paulo).
 */
export type ConnectorJob = 'djen' | 'datajud' | 'domicilio' | 'projuris';

/** Conectores que rodam fora da Vercel (podem passar de 5 minutos e funcionam de fora do Brasil). */
export const LONG_JOBS: ConnectorJob[] = ['datajud', 'domicilio', 'projuris'];

export async function runConnectorJob(k: ConnectorJob) {
  const { CONNECTORS, runConnector } = await import('@/lib/connectors/runner');
  return runConnector(CONNECTORS[k]);
}

async function djenIfDue() {
  if ((process.env.DJEN_ENABLED ?? 'true') === 'false') return 'DJEN pausado (DJEN_ENABLED=false)';
  // o agendador chama de hora em hora; o intervalo escolhido pelo admin (1, 6, 12 ou 24 h) decide se esta hora roda
  const { getDjenIntervalHours } = await import('@/server/settings');
  const hours = await getDjenIntervalHours();
  const hora = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const roda = hours === 1 || (hours === 6 && hora % 6 === 0) || (hours === 12 && (hora === 6 || hora === 18)) || (hours === 24 && hora === 6);
  return roda ? runConnectorJob('djen') : `fora do horário do intervalo de ${hours} h`;
}

export const JOBS: Record<string, () => Promise<unknown>> = {
  digest: async () => `${await (await import('@/server/digest')).sendDailyDeadlineDigest()} e-mail(s)`,
  ptax: async () => `PTAX ${await (await import('@/lib/fx/ptax')).syncPtax()}`,
  'model-catalog': async () => `${await (await import('@/server/ai-admin')).syncModelCatalog()} modelos`,
  // a cada 15 min, direto pelo cron-job.org: confere o limite de IA e se o DJEN parou de rodar (cada parte falha sem derrubar a outra)
  'budget-check': async () => {
    const saude = await (await import('@/server/connector-watch')).checkConnectorHealth().catch((e) => `vigia do DJEN falhou: ${e instanceof Error ? e.message : e}`);
    await (await import('@/server/ai-admin')).checkBudgetAlerts();
    return saude;
  },
  datajud: () => runConnectorJob('datajud'),
  domicilio: () => runConnectorJob('domicilio'),
  projuris: () => runConnectorJob('projuris'),
  djen: djenIfDue,
};
