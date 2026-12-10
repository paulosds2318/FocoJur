'use client';

import { useActionState, useEffect, useState } from 'react';
import type { ActionState } from '@/components/action-form';

/**
 * Barra flutuante da análise em massa: aparece quando há 1 ou mais itens marcados (checkboxes `name` ligados ao form `form`).
 * O <form> é a própria barra; as caixas ficam na tabela e pertencem a ele pelo atributo `form`.
 */
export function BatchAiBar({ name, form, action, max }: { name: string; form: string; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; max: number }) {
  const [n, setN] = useState(0);
  const [state, formAction, pending] = useActionState(action, undefined);
  useEffect(() => {
    const count = () => setN(document.querySelectorAll(`input[name="${name}"][form="${form}"]:checked`).length);
    count();
    document.addEventListener('change', count);
    return () => document.removeEventListener('change', count);
  }, [name, form, state]); // refaz a contagem depois da análise (o formulário limpa as caixas sem avisar)
  if (n < 1 && !state) return null;
  return (
    <form
      id={form} action={formAction} role="region" aria-label="Análise em massa com a IA"
      className="fixed bottom-4 left-1/2 z-30 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-card border border-border bg-surface px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.18)]"
    >
      {n >= 1 && <span className="rounded-full bg-text px-3 py-1 text-[13px] font-extrabold text-on-text" aria-live="polite">{n} {n === 1 ? 'selecionado' : 'selecionados'}</span>}
      {n >= 1 && (
        <button className="btn" type="submit" disabled={pending}>
          {pending ? `Analisando… pode levar até um minuto` : `Pedir sugestão da IA (${Math.min(n, max)})`}
        </button>
      )}
      {n > max && <span className="text-xs font-bold text-warn">Vão só os {max} primeiros por vez.</span>}
      {state?.message && <span className="max-w-xl text-sm font-bold text-ok" role="status">{state.message}</span>}
      {state?.error && <span className="max-w-xl text-sm font-bold text-danger" role="alert">{state.error}</span>}
    </form>
  );
}
