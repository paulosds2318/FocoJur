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
    // erro agregado (várias conexões recusadas) vem com mensagem vazia: mostra o tipo e o código de cada falha, nunca dados da consulta
    const err = e as { name?: string; message?: string; code?: string; errors?: { code?: string; message?: string }[]; cause?: { code?: string; message?: string } };
    const partes = [err.name, err.code, err.message, err.cause?.code, err.cause?.message, ...(err.errors ?? []).map((x) => x.code ?? x.message)].filter(Boolean);
    console.error(`[${nome}] falhou:`, partes.join(' | ').slice(0, 300) || 'erro sem detalhe');
    return 1;
  }
}

main().then((code) => process.exit(code));
