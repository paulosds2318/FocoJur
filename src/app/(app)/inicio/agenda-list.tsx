'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatCaseNumber } from '@/lib/case-number';
import { AgendaEdit } from './agenda-edit';

export type AgendaItem = { id: string; date: string; time: string | null; kind: 'audiencia' | 'prazo' | 'interno' | 'acompanhamento'; title: string; caseNumber: string | null; href: string; who: string | null; whoIds: string[] };

const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const KIND_LABEL = { audiencia: 'Audiência', prazo: 'Prazo limite', interno: 'Prazo interno', acompanhamento: 'Acompanhar' } as const;
const KIND_CLS = { audiencia: 'b-red', prazo: 'b-yel', interno: 'b-gray', acompanhamento: 'b-teal' } as const;
const RANGES = [['0', 'Hoje'], ['7', 'Próximos 7 dias'], ['30', 'Próximos 30 dias'], ['90', 'Próximos 90 dias'], ['all', 'Tudo']] as const;
const KINDS = [['all', 'Todos os tipos'], ['audiencia', 'Audiências'], ['prazo', 'Prazos limite'], ['interno', 'Prazos internos'], ['acompanhamento', 'Acompanhamentos']] as const;

const addDays = (day: string, n: number) => new Date(new Date(`${day}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
const monthOf = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** Agenda com resumo (hoje, amanhã, 7 dias), filtros (período, tipo, só os meus) e destaque de hoje/amanhã: com muitos processos a lista continua legível. */
export function AgendaList({ items, today, userId, canWrite }: { items: AgendaItem[]; today: string; userId: string; canWrite: boolean }) {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>('0');
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('all');
  const [mine, setMine] = useState(false);
  const [limitDays, setLimitDays] = useState(60); // quantos dias mostrar antes de "ver mais"

  const tomorrow = addDays(today, 1);
  const base = useMemo(() => items.filter((e) => (!mine || e.whoIds.includes(userId)) && (kind === 'all' || e.kind === kind)), [items, mine, kind, userId]);
  const count = (from: string, to: string) => base.filter((e) => e.date >= from && e.date <= to).length;
  const end = range === 'all' ? '9999-12-31' : addDays(today, Number(range));
  const shown = base.filter((e) => e.date <= end);
  const byDay = new Map<string, AgendaItem[]>();
  for (const e of shown) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const days = [...byDay.entries()];
  const visible = days.slice(0, limitDays);

  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-xs font-bold ${active ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text-muted hover:text-text'}`;
  const summary: [string, number, string][] = [['Hoje', count(today, today), 'bg-danger-bg text-danger'], ['Amanhã', count(tomorrow, tomorrow), 'bg-warn-bg text-warn'], ['Próximos 7 dias', count(today, addDays(today, 7)), 'bg-surface-3 text-text']];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" aria-label="Resumo da agenda">
        {summary.map(([l, n, cls]) => (
          <div key={l} className={`rounded-control px-3 py-2 ${cls}`}><div className="text-2xl font-extrabold leading-none">{n}</div><div className="text-xs font-bold">{l}</div></div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map(([k, l]) => <button key={k} type="button" className={chip(range === k)} aria-pressed={range === k} onClick={() => { setRange(k); setLimitDays(60); }}>{l}</button>)}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <select className="input !min-h-8 !w-auto !py-0 text-xs" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Tipo de compromisso">
          {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-xs font-bold text-text-muted"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Só os meus</label>
        <span className="ml-auto text-xs text-text-muted">{shown.length} compromisso(s) em {days.length} dia(s)</span>
      </div>
      {days.length === 0 && <p className="rounded-control border border-border p-4 text-sm text-text-muted">{range === '0' ? 'Nada marcado para hoje. Use os filtros acima para ver os próximos dias.' : 'Nada marcado neste filtro.'}</p>}
      <div className="flex max-h-[70vh] flex-col overflow-auto rounded-control border border-border">
        {visible.map(([day, events], idx, all) => {
          const newMonth = idx === 0 || monthOf(all[idx - 1][0]) !== monthOf(day);
          const tone = day === today ? 'bg-danger-bg/60' : day === tomorrow ? 'bg-warn-bg/60' : '';
          return (
            <div key={day}>
              {newMonth && <div className="sticky top-0 z-10 bg-bg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-text-muted">{monthOf(day)}</div>}
              <div className={`flex gap-3 border-t border-border px-3 py-2.5 ${tone}`}>
                <div className="w-16 shrink-0 text-center">
                  <div className="text-xl font-extrabold leading-none">{day.slice(8)}</div>
                  <div className="text-[11px] font-bold uppercase text-text-muted">{WEEKDAY[new Date(`${day}T12:00:00Z`).getUTCDay()]}</div>
                  {(day === today || day === tomorrow) && <div className={`mt-0.5 text-[10px] font-extrabold uppercase ${day === today ? 'text-danger' : 'text-warn'}`}>{day === today ? 'hoje' : 'amanhã'}</div>}
                </div>
                <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
                  {events.map((e, i) => (
                    <li key={i} className={`flex flex-wrap items-center gap-2 text-sm ${e.kind === 'audiencia' ? 'border-l-4 border-primary pl-2' : ''}`}>
                      <span className={`badge ${KIND_CLS[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
                      {e.time && <span className="font-bold tabular-nums">{e.time}</span>}
                      <Link className="font-bold" href={e.href}>{e.title}</Link>
                      {e.caseNumber && <span className="text-xs text-text-muted">{formatCaseNumber(e.caseNumber)}</span>}
                      {e.who && <span className="text-xs text-text-muted">· {e.who}</span>}
                      {canWrite && <AgendaEdit kind={e.kind} id={e.id} date={e.date} time={e.time} />}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
        {days.length > visible.length && (
          <button type="button" className="border-t border-border px-3 py-2.5 text-sm font-bold text-link hover:bg-bg" onClick={() => setLimitDays((n) => n + 60)}>Ver mais {days.length - visible.length} dia(s)</button>
        )}
      </div>
    </div>
  );
}
