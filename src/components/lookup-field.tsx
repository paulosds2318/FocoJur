'use client';

import { useState, useTransition } from 'react';
import { addLookupInlineAction } from '@/app/(app)/lookup-inline';

type Opt = { id: string; label: string };

/** Lista suspensa de uma lista oficial, com a opção de incluir um item novo na hora (fica disponível para todos). */
export function LookupField({
  type, name, label, options, defaultId = '', noun = 'item',
}: { type: string; name: string; label: string; options: Opt[]; defaultId?: string; noun?: string }) {
  const [list, setList] = useState(options);
  const [value, setValue] = useState(defaultId);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  const add = () => start(async () => {
    const r = await addLookupInlineAction(type, text);
    if (!r.ok || !r.id) { setErr(r.error ?? 'Não foi possível incluir.'); return; }
    setList((l) => [...l, { id: r.id!, label: r.label ?? text }]);
    setValue(r.id);
    setText(''); setErr(''); setAdding(false);
  });

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1"><span className="label">{label}</span>
        <select className="input" name={name} value={value} onChange={(e) => setValue(e.target.value)}><option value="">—</option>{list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      {adding ? (
        <span className="flex flex-wrap items-center gap-2">
          <input className="input min-w-0 flex-1" value={text} placeholder={`Nome do novo ${noun}`} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn-secondary" disabled={pending || !text.trim()} onClick={add}>{pending ? 'Incluindo…' : 'Incluir'}</button>
          <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setErr(''); }}>Cancelar</button>
        </span>
      ) : (
        <button type="button" className="btn-ghost -ml-2.5 self-start text-xs" onClick={() => setAdding(true)}>+ Incluir novo {noun}</button>
      )}
      {err && <span role="alert" className="text-xs font-bold text-danger">{err}</span>}
    </div>
  );
}
