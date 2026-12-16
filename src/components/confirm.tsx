'use client';

import { useEffect, useRef } from 'react';

export type ConfirmText = { title: string; message?: string; confirmLabel?: string; danger?: boolean };

/** Pop-up de confirmação (diálogo nativo: foco preso, Esc cancela). Use `ConfirmButton` ou a prop `confirm` do ActionForm. */
export function ConfirmDialog({ open, text, onCancel, onConfirm }: { open: boolean; text: ConfirmText; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onCancel(); }} onClick={(e) => { if (e.target === ref.current) onCancel(); }}
      aria-labelledby="confirm-title" className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-text shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop:bg-black/50 print:hidden">
      <div className="flex flex-col gap-2 p-5">
        <h2 id="confirm-title" className="text-lg font-extrabold">{text.title}</h2>
        {text.message && <p className="text-sm text-soft">{text.message}</p>}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
        <button type="button" className="btn-secondary" onClick={onCancel} autoFocus>Cancelar</button>
        <button type="button" className="btn" onClick={onConfirm}>{text.confirmLabel ?? 'Confirmar'}</button>
      </div>
    </dialog>
  );
}
