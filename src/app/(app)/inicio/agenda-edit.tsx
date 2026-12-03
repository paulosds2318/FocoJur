'use client';

import { useState, useTransition } from 'react';
import { rescheduleAgendaAction } from './agenda-actions';

/** Remarcar direto na Agenda: botão "Remarcar" abre data (e hora, quando o compromisso tem) no próprio item. */
export function AgendaEdit({ kind, id, date, time }: { kind: 'audiencia' | 'prazo' | 'interno' | 'acompanhamento'; id: string; date: string; time: string | null }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(date);
  const [t, setT] = useState(time ?? '');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const hasTime = kind === 'audiencia' || kind === 'prazo';

  if (!open) {
    return <button type="button" className="text-xs font-bold text-link underline-offset-2 hover:underline" onClick={() => setOpen(true)} aria-label="Remarcar compromisso">Remarcar</button>;
  }
  const save = () => start(async () => {
    setErr('');
    const res = await rescheduleAgendaAction({ kind, id, date: d, time: hasTime ? t : undefined });
    if (res.ok) setOpen(false); else setErr(res.error ?? 'Não foi possível salvar.');
  });
  return (
    <span className="flex basis-full flex-wrap items-center gap-2 rounded-control bg-surface-3 p-2">
      <input className="input !min-h-9 !w-auto" type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Nova data" />
      {hasTime && <input className="input !min-h-9 !w-auto" type="time" value={t} onChange={(e) => setT(e.target.value)} aria-label="Novo horário" required={kind === 'audiencia'} />}
      <button type="button" className="btn !min-h-9" disabled={pending} onClick={save}>{pending ? 'Salvando…' : 'Salvar'}</button>
      <button type="button" className="btn-secondary !min-h-9" disabled={pending} onClick={() => { setOpen(false); setErr(''); setD(date); setT(time ?? ''); }}>Cancelar</button>
      {err && <span role="alert" className="text-xs font-bold text-danger">{err}</span>}
    </span>
  );
}
