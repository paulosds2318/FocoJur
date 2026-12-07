/**
 * Roda uma rotina agendada direto, sem passar pela Vercel (que corta a chamada em 300 s). Usado pelo GitHub Actions
 * (.github/workflows/cron.yml) para os conectores: `pnpm tsx scripts/rotina.ts djen`.
 * O repositório é público e o log do Actions também: imprime só o resultado resumido, nunca texto de publicação nem segredo.
 */
import 'dotenv/config';

async function main() {
  const { JOBS } = await import('@/server/rotinas');
  const nome = process.argv[2] ?? '';
  const run = JOBS[nome];
  if (!run) {
    console.error(`rotina desconhecida: "${nome}". Opções: ${Object.keys(JOBS).join(', ')}`);
    return 2;
  }
  try {
    const out = await run();
    if (typeof out === 'object' && out !== null && 'status' in out) {
      const r = out as { status: string; found?: number; created?: number; warnings?: unknown[]; error?: string };
      console.log(`[${nome}] ${r.status}` + (r.found !== undefined ? ` · encontrados ${r.found} · novos ${r.created ?? 0}` : '') + (r.warnings?.length ? ` · avisos ${r.warnings.length}` : ''));
      if (r.error) console.error(`[${nome}] erro: ${r.error.slice(0, 200)}`);
      return r.status === 'error' ? 1 : 0;
    }
    console.log(`[${nome}]`, typeof out === 'string' ? out.slice(0, 200) : 'ok');
    return 0;
  } catch (e) {
    console.error(`[${nome}] falhou:`, (e instanceof Error ? e.message : String(e)).slice(0, 200));
    return 1;
  }
}

main().then((code) => process.exit(code));
