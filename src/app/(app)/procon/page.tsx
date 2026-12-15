import Link from 'next/link';
import { Pager } from '@/components/pager';
import { requireUser } from '@/lib/auth/session';
import { formatCaseNumber } from '@/lib/case-number';
import { dateBr, money } from '@/lib/format';
import { parseCaseFilters } from '@/lib/case-filters';
import { searchCases } from '@/server/cases';
import { listUsers } from '@/server/users';
import { RefreshButton } from '@/components/refresh-button';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KIND = { digital: 'Digital', physical: 'Físico' } as const;

/** Área do Procon: igual à de Processos, só com a carteira Procon (reclamações em órgãos de defesa do consumidor). */
export default async function ProconPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireUser();
  const sp = await searchParams;
  const f = { ...parseCaseFilters(sp), portfolio: 'procon' };
  const [{ rows, total, page, pageSize }, users] = await Promise.all([searchCases(f), listUsers()]);
  const canWrite = session.user.role !== 'viewer';
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (k !== 'page' && one(v)) u.set(k, one(v));
    u.set('page', String(p));
    return `/procon?${u}`;
  };

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-extrabold">Procon</h1>
          <p className="text-[15px] text-text-muted">Reclamações e audiências em órgãos de defesa do consumidor. Funciona como Processos: ficha, partes, prazos, tarefas e histórico.</p>
        </div>
        <div className="flex flex-wrap gap-2"><RefreshButton />{canWrite && <Link className="btn" href="/processos/novo?carteira=procon">Novo Procon</Link>}</div>
      </header>

      <form method="get" className="card flex flex-col gap-3 p-4" aria-label="Busca e filtros">
        <label className="flex flex-col gap-1">
          <span className="label">Buscar</span>
          <input className="input" name="q" defaultValue={f.q} placeholder="Número do Procon, parte, contrato ou placa" />
        </label>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          <label className="flex flex-col gap-1"><span className="label">Situação</span>
            <select className="input" name="status" defaultValue={f.status ?? 'open'}><option value="open">Em andamento</option><option value="closed">Encerrado</option><option value="all">Todos</option></select></label>
          <label className="flex flex-col gap-1"><span className="label">UF</span><input className="input" name="state" maxLength={2} defaultValue={f.state} placeholder="Todas" /></label>
          <label className="flex flex-col gap-1"><span className="label">Responsável</span>
            <select className="input" name="ownerId" defaultValue={f.ownerId ?? ''}><option value="">Todas</option>{users.filter((u) => u.role !== 'viewer').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        </div>
        <div className="flex gap-2"><button className="btn" type="submit">Filtrar</button><Link className="btn-secondary" href="/procon">Limpar</Link></div>
      </form>

      <section className="card flex flex-col pt-2" aria-label="Lista do Procon">
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Número</th><th>Órgão</th><th>Tipo</th><th>Protocolo</th><th>Local</th><th>Loja</th><th className="text-right">Valor de risco</th><th>Responsável</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="text-text-muted">Nenhum Procon encontrado.</td></tr>}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link className="font-extrabold" href={`/processos/${r.id}`}>{formatCaseNumber(r.number)}</Link>
                    <div className="text-xs text-text-muted">{r.plaintiff ?? '—'} · cadastrado em {dateBr(r.createdAt)}</div>
                  </td>
                  <td>{r.proconAgency ?? '—'}</td>
                  <td>{r.proconKind ? KIND[r.proconKind] : '—'}</td>
                  <td>{r.proconTracking ?? '—'}</td>
                  <td className="whitespace-nowrap">{[r.city, r.state].filter(Boolean).join(' - ') || '—'}</td>
                  <td>{r.costCenter ?? '—'}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{money(r.riskTotal)}</td>
                  <td>{r.ownerName ?? '—'}{r.closedAt && <div><span className="badge b-gray">Encerrado</span></div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager page={page} size={pageSize} total={total} href={qs} label="Procon" />
      </section>
    </>
  );
}
