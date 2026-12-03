'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { formatCaseNumber } from '@/lib/case-number';
import type { AgendaItem } from './agenda-list';

export type LateItem = { id: string; title: string; dueDate: string; caseNumber: string | null; who: string | null };
const KIND = { audiencia: 'Audiência', prazo: 'Prazo limite', interno: 'Prazo interno', acompanhamento: 'Acompanhar' } as const;
const CLS = { audiencia: 'b-red', prazo: 'b-yel', interno: 'b-gray', acompanhamento: 'b-teal' } as const;
const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const add = (d: string, n: number) => new Date(new Date(`${d}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

/**
 * Lembrete ao abrir o sistema: pop-up uma vez por dia (por navegador) com atrasados, hoje, amanhã e audiências/prazos limite dos próximos 7 dias.
 * O botão "Lembretes" no topo da tela reabre quando quiser.
 */
export function Lembretes({ userId, today, late, upcoming, staleCount }: { userId: string; today: string; late: LateItem[]; upcoming: AgendaItem[]; staleCount: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  const key = `focojur-lembrete:${userId}:${today}`;
  const tomorrow = add(today, 1);
  const week = add(today, 7);
  const hoje = upcoming.filter((e) => e.date === today);
  const amanha = upcoming.filter((e) => e.date === tomorrow);
  const semana = upcoming.filter((e) => e.date > tomorrow && e.date <= week && (e.kind === 'audiencia' || e.kind === 'prazo'));
  const total = late.length + hoje.length + amanha.length + semana.length + (staleCount > 0 ? 1 : 0);

  useEffect(() => {
    setMounted(true);
    if (total > 0 && !localStorage.getItem(key)) ref.current?.showModal();
  }, [key, total]);
  const close = () => { localStorage.setItem(key, '1'); ref.current?.close(); };

  const row = (e: AgendaItem, i: number) => (
    <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`badge ${CLS[e.kind]}`}>{KIND[e.kind]}</span>
      {e.time && <span className="font-bold tabular-nums">{e.time}</span>}
      <Link className="font-bold" href={e.href} onClick={close}>{e.title}</Link>
      {e.caseNumber && <span className="text-xs text-text-muted">{formatCaseNumber(e.caseNumber)}</span>}
      {e.whoIds.includes(userId) && <span className="badge b-teal">meu</span>}
    </li>
  );
  const group = (title: string, tone: string, items: React.ReactNode[]) => items.length === 0 ? null : (
    <section className="flex flex-col gap-1.5"><h3 className={`text-sm font-extrabold ${tone}`}>{title} · {items.length}</h3><ul className="flex flex-col gap-1.5">{items}</ul></section>
  );

  return (
    <>
      <button type="button" className="btn-secondary print:hidden" onClick={() => ref.current?.showModal()} aria-haspopup="dialog">
        Lembretes{mounted && total > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs font-extrabold text-white">{total}</span>}
      </button>
      <dialog ref={ref} aria-label="Lembretes do dia" onClick={(e) => { if (e.target === ref.current) close(); }} onCancel={close}
        className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-text shadow-[0_12px_40px_rgba(0,0,0,0.3)] backdrop:bg-black/50 print:hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="text-lg font-extrabold">Lembretes de hoje</h2>
          <button type="button" className="btn-ghost px-2.5" onClick={close} aria-label="Fechar">✕</button>
        </div>
        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto p-5">
          {total === 0 && <p className="text-sm text-text-muted">Nada atrasado nem marcado para os próximos dias. 🎉</p>}
          {staleCount > 0 && (
            <section className="flex flex-col gap-1.5 rounded-control bg-warn-bg px-3.5 py-3">
              <h3 className="text-sm font-extrabold text-warn">Processos parados · {staleCount}</h3>
              <p className="text-sm">{staleCount === 1 ? 'Há 1 processo em andamento' : `Há ${staleCount} processos em andamento`} sem nenhuma movimentação há mais de 30 dias (sem contar os que aguardam sentença).</p>
              <Link className="text-sm font-bold" href="/processos?monitoring=stale" onClick={close}>Ver os processos parados</Link>
            </section>
          )}
          {group('Atrasados', 'text-danger', late.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="badge b-red">Venceu {dm(l.dueDate)}</span>
              <Link className="font-bold" href={`/tarefas/${l.id}`} onClick={close}>{l.title}</Link>
              {l.caseNumber && <span className="text-xs text-text-muted">{formatCaseNumber(l.caseNumber)}</span>}
              <span className="text-xs text-text-muted">· {l.who ?? 'Sem responsável'}</span>
            </li>
          )))}
          {group('Hoje', 'text-danger', hoje.map(row))}
          {group('Amanhã', 'text-warn', amanha.map(row))}
          {group('Audiências e prazos limite dos próximos 7 dias', 'text-text', semana.map((e, i) => (
            <li key={i} className="flex gap-2"><span className="w-12 shrink-0 text-sm font-bold tabular-nums text-text-muted">{dm(e.date)}</span><ul className="flex-1">{row(e, i)}</ul></li>
          )))}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <span className="text-xs text-text-muted">Aparece uma vez por dia. O botão “Lembretes” abre de novo.</span>
          <button type="button" className="btn" onClick={close}>Entendi</button>
        </div>
      </dialog>
    </>
  );
}
