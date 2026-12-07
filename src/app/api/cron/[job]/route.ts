import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { JOBS } from '@/server/rotinas';

// Na Vercel não existe o worker (pg-boss): as rotinas curtas são chamadas a esta rota pelo GitHub Actions. Os conectores longos
// (djen, datajud, projuris, domicilio) rodam direto no Actions (scripts/rotina.ts), porque aqui a chamada é cortada em 300 s.
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function autorizado(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;
  const a = Buffer.from(req.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request, ctx: { params: Promise<{ job: string }> }) {
  if (!autorizado(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 });
  const { job } = await ctx.params;
  const run = JOBS[job];
  if (!run) return NextResponse.json({ error: 'rotina desconhecida' }, { status: 404 });
  try {
    const out = await run();
    console.log(`[cron:${job}]`, out ?? 'ok');
    return NextResponse.json({ job, ok: true, out: out ?? null });
  } catch (e) {
    console.error(`[cron:${job}]`, e);
    return NextResponse.json({ job, ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
