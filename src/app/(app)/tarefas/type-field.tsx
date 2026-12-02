'use client';

import { useState, useTransition } from 'react';
import { addTaskTypeAction } from './actions';

type Opt = { id: string; label: string };

/** Tipos em que se pede a data e hora literais da audiência (além dos prazos). */
export const isHearingType = (label: string | undefined) => /audi[êe]ncia/i.test(label ?? '');

/**
 * Lista suspensa dos tipos de tarefa, com opção de incluir um tipo novo na hora. Quando o tipo escolhido é uma audiência,
 * abre o campo da data e hora da audiência.
 */
export function TypeField({ types, defaultId = '', defaultHearing = '' }: { types: Opt[]; defaultId?: string; defaultHearing?: string }) {
  const [list, setList] = useState(types);
  const [typeId, setTypeId] = useState(defaultId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const hearing = isHearingType(list.find((t) => t.id === typeId)?.label);

  const add = () => start(async () => {
    const r = await addTaskTypeAction(name);
    if (!r.ok || !r.id) { setErr(r.error ?? 'Não foi possível incluir.'); return; }
    setList((l) => [...l, { id: r.id!, label: r.label ?? name }]);
    setTypeId(r.id);
    setName(''); setErr(''); setAdding(false);
  });

  return (
    <>
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1"><span className="label">Tipo</span>
          <select className="input" name="typeId" value={typeId} onChange={(e) => setTypeId(e.target.value)}><option value="">—</option>{list.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        {adding ? (
          <span className="flex flex-wrap items-center gap-2">
            <input className="input min-w-0 flex-1" value={name} placeholder="Nome do novo tipo" onChange={(e) => setName(e.target.value)} />
            <button type="button" className="btn-secondary" disabled={pending || !name.trim()} onClick={add}>{pending ? 'Incluindo…' : 'Incluir'}</button>
            <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setErr(''); }}>Cancelar</button>
          </span>
        ) : (
          <button type="button" className="btn-ghost -ml-2.5 self-start text-xs" onClick={() => setAdding(true)}>+ Incluir novo tipo</button>
        )}
        {err && <span role="alert" className="text-xs font-bold text-danger">{err}</span>}
      </div>
      {hearing && (
        <label className="flex flex-col gap-1"><span className="label">Data e hora da audiência</span>
          <input className="input" type="datetime-local" name="hearingAt" defaultValue={defaultHearing} required />
          <span className="text-xs text-text-muted">Além dos prazos interno e limite.</span></label>
      )}
    </>
  );
}
