'use client';

import { useActionState, useEffect, useState } from 'react';
import type { ActionState } from '@/components/action-form';
import { ConfirmButton } from './confirm-button';

/**
 * Barra de ações em lote: flutua no rodapé, centralizada, e só aparece quando há itens marcados (com o contador).
 * Os botões e o seletor pertencem ao <form id={form}> (atributo `form`), então podem ficar fora dele.
 * O alerta só sai da fila ao ser ignorado (com motivo) ou ao virar tarefa: "Ignorar selecionados" exige o motivo (o navegador avisa).
 */
export function BatchBar({ name, form, reasons, aiAction }: { name: string; form: string; reasons: readonly string[]; aiAction?: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [n, setN] = useState(0);
  const [ai, aiFormAction, aiPending] = useActionState(aiAction ?? (async () => undefined), undefined);
  useEffect(() => {
    const count = () => setN(document.querySelectorAll(`input[name="${name}"][form="${form}"]:checked`).length);
    document.addEventListener('change', count);
    return () => document.removeEventListener('change', count);
  }, [name, form, ai]); // refaz a contagem depois da IA (o formulário limpa as caixas sem avisar)
  if (n === 0 && !ai) return null;
  return (
    <div
      role="region" aria-label="Ações em lote"
      className="fixed bottom-4 left-1/2 z-30 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-card border border-border bg-surface px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.18)]"
    >
      {n > 0 && <span className="rounded-full bg-text px-3 py-1 text-[13px] font-extrabold text-on-text" aria-live="polite">{n} {n === 1 ? 'selecionado' : 'selecionados'}</span>}
      {n > 0 && aiAction && (
        <button form={form} formAction={aiFormAction} formNoValidate className="btn-secondary" type="submit" disabled={aiPending}>
          {aiPending ? 'Gerando… pode levar até um minuto' : 'Gerar resumo e prazo com a IA'}
        </button>
      )}
      {ai?.message && <span className="max-w-md text-sm font-bold text-ok" role="status">{ai.message}</span>}
      {ai?.error && <span className="max-w-md text-sm font-bold text-danger" role="alert">{ai.error}</span>}
      {n > 0 && <select form={form} className="input w-56" name="reason" defaultValue="" required aria-label="Motivo para ignorar">
        <option value="" disabled>Motivo para ignorar…</option>
        {reasons.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>}
      {n > 0 && <ConfirmButton form={form} className="btn" name="op" value="discard" title="Ignorar os itens selecionados?" message="Eles saem da fila de pendentes. O motivo fica registrado." confirmLabel="Ignorar">Ignorar selecionados</ConfirmButton>}
    </div>
  );
}
